#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const { collectSellerFeed, FeedError } = require('./lib/seller-feed-transport.cjs');

function readConfig(file, maxSize) {
  const stat = fs.statSync(file);
  if (!stat.isFile() || stat.size > maxSize) throw new FeedError('invalid_config_file');
  const bytes = fs.readFileSync(file);
  if (bytes.length > maxSize) throw new FeedError('invalid_config_file');
  return JSON.parse(bytes);
}

async function run(args, { fetchImpl, now } = {}) {
  const options = {};
  for (let i = 0; i < args.length; i++) {
    const flag = args[i], value = args[++i];
    if (!['--config', '--output'].includes(flag) || options[flag] || !value || value.startsWith('--')) throw new FeedError('invalid_options');
    options[flag] = value;
  }
  if (!options['--config'] || !options['--output']) throw new FeedError('missing_options');
  const root = fs.realpathSync(path.resolve(__dirname, '..'));
  const outputPath = path.resolve(options['--output']);
  const directory = fs.realpathSync(path.dirname(outputPath));
  const output = path.join(directory, path.basename(outputPath));
  for (const file of [outputPath, output]) {
    const relative = path.relative(root, file);
    if (relative === '' || !path.isAbsolute(relative) && relative !== '..' && !relative.startsWith('..' + path.sep)) throw new FeedError('private_output_required');
  }
  if (fs.existsSync(output)) throw new FeedError('candidate_output_must_be_new');
  const config = readConfig(options['--config'], 128 * 1024);
  const operatorPolicy = readConfig(path.join(root, 'catalog/operator-collection-policy.json'), 128 * 1024);
  const { candidates, ...report } = await collectSellerFeed(config, operatorPolicy, { fetchImpl, now });
  const text = JSON.stringify(candidates, null, 2) + '\n';
  if (Buffer.byteLength(text) > 4 * 1024 * 1024) throw new FeedError('candidate_too_large');
  const temporary = path.join(directory, '.seller-feed-' + randomUUID());
  fs.writeFileSync(temporary, text, { flag: 'wx', mode: 0o600 });
  try { fs.linkSync(temporary, output); } finally { fs.unlinkSync(temporary); }
  return { ...report, candidateFileSha256: createHash('sha256').update(text).digest('hex') };
}

if (require.main === module) {
  run(process.argv.slice(2)).then(report => {
    process.stdout.write(JSON.stringify(report) + '\n');
  }).catch(error => {
    const code = error instanceof FeedError ? error.message : 'invalid_source_or_collection_failed';
    process.stderr.write('Seller feed rejected: ' + code + '\n');
    process.exitCode = 1;
  });
}

module.exports = { run };
