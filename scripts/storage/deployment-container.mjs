/** Select the declared deployment, never an arbitrarily ordered QA replica. */
export function deploymentContainer(containers, project, service, declaredName) {
  const matches = containers.filter((item) =>
    item.Config.Labels?.['com.docker.compose.project'] === project
    && item.Config.Labels?.['com.docker.compose.service'] === service
    && item.Config.Labels?.['com.docker.compose.oneoff'] !== 'True'
    && (!declaredName || item.Name === `/${declaredName}`));
  if (matches.length > 1) throw new Error(`Ambiguous deployment containers: ${service}`);
  return matches[0];
}
