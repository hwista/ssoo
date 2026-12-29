import {
  ATTACHMENT_SANDBOX_CSP,
  resolveAttachmentContentSecurityPolicy,
  resolveAttachmentDisposition,
} from '../../src/modules/dms/file/file.constants.js';

// DMS 보안 #5(4차 진단): 스크립트를 실행할 수 있는 첨부는 inline으로 열지 않고, 첨부 응답에는 sandbox CSP를 붙인다.
describe('DMS attachment security', () => {
  it.each(['a.html', 'a.htm', 'a.svg', 'a.xml', 'A.XML'])('serves %s as a download', (name) => {
    expect(resolveAttachmentDisposition(name)).toBe('attachment');
  });

  it.each(['a.png', 'a.pdf', 'a.txt', 'a.json'])('keeps %s inline unless download is requested', (name) => {
    expect(resolveAttachmentDisposition(name)).toBe('inline');
    expect(resolveAttachmentDisposition(name, '1')).toBe('attachment');
  });

  it('sandboxes every attachment type except PDF', () => {
    for (const type of ['image/png', 'text/plain', 'application/json', 'application/xml', 'text/html', 'image/svg+xml']) {
      expect(resolveAttachmentContentSecurityPolicy(type)).toBe(ATTACHMENT_SANDBOX_CSP);
    }
    expect(ATTACHMENT_SANDBOX_CSP).toMatch(/^sandbox;/u);
    expect(ATTACHMENT_SANDBOX_CSP).toContain("default-src 'none'");
  });

  it('keeps PDF without a sandbox CSP so the browser viewer still opens it', () => {
    expect(resolveAttachmentContentSecurityPolicy('application/pdf')).toBeNull();
  });
});
