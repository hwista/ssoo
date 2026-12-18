"""Read-only Docker runtime snapshot, comparison and health probes for an approved Ubuntu VHD compaction.

Copied into each run directory next to checkpoint.py (like maintenance-lease.sh and native.cs) and sealed there.
"""
import datetime, hashlib, json, subprocess, urllib.request

# A Docker engine restart can re-report unset DNS lists as [] instead of null (2026-12-18 bud-d containers).
# Only that representation change is equivalent; every other field, and a DNS key that appears or disappears,
# must still match exactly.
UNSET_DNS_KEYS = ('Dns', 'DnsOptions', 'DnsSearch')

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

def docker(*args):
    return subprocess.check_output(['docker', *args], text=True, timeout=60)

def config_digest(config, host_config):
    return hashlib.sha256(json.dumps({'config': config, 'hostConfig': host_config}, sort_keys=True).encode()).hexdigest()

def config_digests(config, host_config):
    """The exact digest first, then the digests with every present unset DNS list written as null and as []."""
    digests = [config_digest(config, host_config)]
    for empty in (None, []):
        variant = dict(host_config)
        for key in UNSET_DNS_KEYS:
            if key in variant and (variant[key] is None or variant[key] == []):
                variant[key] = empty
        digest = config_digest(config, variant)
        if digest not in digests:
            digests.append(digest)
    return digests

def container_record(c):
    digests = config_digests(c['Config'], c['HostConfig'])
    return {'name': c['Name'], 'image': c['Image'], 'running': c['State']['Running'],
            'status': c['State']['Status'], 'health': c['State'].get('Health', {}).get('Status'),
            'configSha256': digests[0], 'configSha256Equivalents': digests,
            'mounts': [{k: m.get(k) for k in ['Type', 'Source', 'Destination', 'RW']} for m in c['Mounts']]}

def snapshot():
    ids = docker('ps', '-aq', '--no-trunc').split()
    records = json.loads(docker('inspect', *ids))
    data = {'at': now(), 'engineId': docker('info', '--format', '{{.ID}}').strip(), 'containers': {},
            'images': sorted(set(docker('image', 'ls', '-q', '--no-trunc').split())),
            'volumeNames': sorted(docker('volume', 'ls', '-q').split()),
            'buildStates': docker('buildx', 'history', 'ls', '--format', '{{.Status}}').splitlines()}
    for c in records:
        data['containers'][c['Id']] = container_record(c)
    return data

def compare(before, after):
    """Baselines from earlier runs hold only configSha256; the current side supplies the equivalents."""
    assert before['engineId'] == after['engineId'], 'engine changed'
    assert set(before['containers']) == set(after['containers']), 'container IDs changed'
    assert set(before['images']) == set(after['images']), 'image IDs changed'
    assert set(before['volumeNames']) == set(after['volumeNames']), 'volumes changed'
    for key, old in before['containers'].items():
        current = after['containers'][key]
        assert sorted(old['mounts'], key=lambda m: m['Destination']) == sorted(current['mounts'], key=lambda m: m['Destination']), 'mounts changed'
        for field in ['name', 'image', 'running']:
            assert old[field] == current[field], f'container preservation failed: {key} {field}'
        equivalents = current.get('configSha256Equivalents') or [current['configSha256']]
        assert old['configSha256'] in equivalents, f'container preservation failed: {key} configSha256'
        if old['health'] == 'healthy':
            assert current['health'] == 'healthy', f'health not restored: {key}'

def health():
    result = {}
    for port in [3000, 3001, 3002, 3003, 3004, 4000]:
        path = '/api/health/readiness' if port == 4000 else '/login'
        with urllib.request.urlopen(f'http://127.0.0.1:{port}{path}', timeout=30) as response:
            result[str(port)] = {'status': response.status}
            assert response.status == 200
            if port == 4000:
                body = json.load(response)
                assert body['success'] and body['data']['status'] == 'ready'
    return result
