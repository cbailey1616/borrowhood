/* Read-only adapter for the exact pinned EAS CLI's own GraphQL client and queries.
 * Only the known Borrowhood project and artifact IDs are supported.
 * stdout contains only the minimum needed provenance/history fields; raw errors
 * and payloads (which can include signed archive URLs) never reach workflow logs.
 */
const fs = require('node:fs');
const path = require('node:path');
const PROJECT = '7ac93977-f96c-4e47-a9c5-c1802b9ae3d5';
const IDS = new Set(['c14fe4d5-8d66-41fb-9bb6-0bcfae6ab788', '2b2ac2b6-c776-43c1-a13b-4d96c1d121dd']);

function identity(app) {
  if (app?.id !== PROJECT || app.slug !== 'borrowhood' || app.ownerAccount?.name !== 'cbailey1616') {
    throw new Error('Unexpected Expo app identity');
  }
}

async function read({ client, AppQuery, BuildQuery, SubmissionQuery }, mode, argument) {
  const verifiedApp = await AppQuery.byIdAsync(client, PROJECT);
  identity(verifiedApp);
  if (mode === 'builds') {
    const items = await BuildQuery.viewBuildsOnAppAsync(client, {
      appId: PROJECT, offset: 0, limit: 50, filter: {},
    });
    if (!Array.isArray(items) || !items.length || items.length > 50) throw new Error('Bad build history');
    return { id: PROJECT, builds: items.map(b => {
      identity(b.app);
      return { id: b.id, platform: b.platform, appBuildVersion: b.appBuildVersion, createdAt: b.createdAt };
    }) };
  }
  if (mode === 'build-submissions') {
    if (!IDS.has(argument)) throw new Error('Unexpected build ID');
    const b = await BuildQuery.withSubmissionsByIdAsync(client, argument, {useCache: false});
    identity(b.app);
    if (b.id !== argument || !Array.isArray(b.submissions)) throw new Error('Bad exact-build history');
    return { id: b.id, submissions: b.submissions.map(s => {
      identity(s.app);
      return { id: s.id };
    }) };
  }
  if (mode === 'submissions') {
    const offset = Number(argument);
    if (!/^\d+$/.test(argument) || !Number.isInteger(offset) || offset < 0 || offset >= 1000 || offset % 50) {
      throw new Error('Unexpected pagination');
    }
    const items = await SubmissionQuery.allForAppAsync(client, PROJECT, {offset, limit: 50});
    if (!Array.isArray(items) || items.length > 50) throw new Error('Bad submission history');
    return { id: PROJECT, submissions: items.map(s => {
      identity(s.app);
      if (s.submittedBuild !== null) identity(s.submittedBuild?.app);
      return { id: s.id, platform: s.platform, createdAt: s.createdAt, submittedBuild:
        s.submittedBuild === null ? null : { id: s.submittedBuild.id, appBuildVersion: s.submittedBuild.appBuildVersion } };
    }) };
  }
  throw new Error('Unexpected read mode');
}

if (require.main === module) {
  (async () => {
    // The existing Expo GitHub action installs the pinned CLI. Resolve the
    // actual executable's bin/run symlink, not a separate downloaded package.
    const install = path.dirname(path.dirname(fs.realpathSync(process.argv[2])));
    const pkg = JSON.parse(fs.readFileSync(path.join(install, 'package.json')));
    if (pkg.name !== 'eas-cli' || pkg.version !== '24.2.0' || !process.env.EXPO_TOKEN
        || process.env.EXPO_STAGING || process.env.EXPO_LOCAL) throw new Error('Unexpected EAS installation');
    const fromCli = name => require(path.join(install, 'build', name));
    const {createGraphqlClient} = fromCli('commandUtils/context/contextUtils/createGraphqlClient.js');
    const {AppQuery} = fromCli('graphql/queries/AppQuery.js');
    const {BuildQuery} = fromCli('graphql/queries/BuildQuery.js');
    const {SubmissionQuery} = fromCli('graphql/queries/SubmissionQuery.js');
    const client = createGraphqlClient({accessToken: process.env.EXPO_TOKEN, sessionSecret: null});
    const result = await read({client, AppQuery, BuildQuery, SubmissionQuery}, process.argv[3], process.argv[4]);
    process.stdout.write(JSON.stringify(result) + '\n');
  })().catch(() => { console.error('Pinned EAS read-only history request failed.'); process.exitCode = 1; });
}
module.exports = {read};
