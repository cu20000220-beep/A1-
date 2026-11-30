#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { compileCatalog, parseCsv, sha, validateSnapshot } = require('./lib/product-catalog.cjs');

const fileLimit = 4 * 1024 * 1024;
const productLimit = 100;

function parseOptions(args) {
  const options = { inputs: [] };
  for (let i = 0; i < args.length; i++) {
    const key = args[i];
    if (key === '--inspect') {
      options.inspect = true;
      continue;
    }

    const value = args[++i];
    if (!['--input', '--approvals', '--output', '--now'].includes(key) || !value || value.startsWith('--')) {
      throw Error('Unknown or missing option');
    }
    if (key === '--input') {
      options.inputs.push(path.resolve(value));
    } else {
      if (options[key]) throw Error('Duplicate option');
      options[key] = value;
    }
  }
  return options;
}

function readSellerFile(inputPath, approvals, options) {
  const stat = fs.statSync(inputPath);
  if (!stat.isFile()) throw Error('Seller input must be a local file');
  if (stat.size > fileLimit) throw Error('Seller file exceeds 4 MiB');
  const raw = fs.readFileSync(inputPath);
  if (raw.length > fileLimit) throw Error('Seller file exceeds 4 MiB');
  const source = raw.toString('utf8');
  const input = path.extname(inputPath).toLowerCase() === '.csv' ? parseCsv(source) : JSON.parse(source);
  return compileCatalog(input, approvals, { ...options, inputSha256: sha(raw) });
}

try {
  const options = parseOptions(process.argv.slice(2));
  const { inputs, inspect } = options;
  if (!inputs.length || !options['--approvals'] || (!inspect && !options['--output'])) {
    throw Error('Usage: node scripts/import-product-catalog.cjs --input seller.json|csv [--input another-seller.json|csv] --approvals catalog/source-approvals.json [--inspect | --output assets/approved-products.json] [--now ISO]');
  }
  if (inspect && inputs.length !== 1) throw Error('Inspect each seller file separately');
  if (inputs.length > productLimit) throw Error('Too many seller input files');
  if (new Set(inputs).size !== inputs.length) throw Error('Duplicate seller input file');

  const approvalPath = path.resolve(options['--approvals']);
  const outputPath = options['--output'] && path.resolve(options['--output']);
  if (outputPath && (inputs.includes(outputPath) || outputPath === approvalPath)) {
    throw Error('Output must not overwrite input or approvals');
  }
  const approvals = JSON.parse(fs.readFileSync(approvalPath, 'utf8'));
  const now = options['--now'] ? Date.parse(options['--now']) : Date.now();

  if (inspect) {
    const result = readSellerFile(inputs[0], approvals, { now, inspect });
    const report = {
      mode: 'inspection-only',
      registeredProducts: 0,
      candidateCount: result.snapshot.products.length,
      inputSha256: result.inputSha256,
      productsSha256ByApproval: result.digests
    };
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    const snapshot = { version: 1, generatedAt: now, products: [] };
    for (const inputPath of inputs) {
      const result = readSellerFile(inputPath, approvals, { now });
      snapshot.products.push(...result.snapshot.products);
      if (snapshot.products.length > productLimit) throw Error('Public snapshot exceeds 100 products');
    }
    validateSnapshot(snapshot, approvals, now);
    const publicText = JSON.stringify(snapshot, null, 2) + '\n';
    if (Buffer.byteLength(publicText) > 1000000) throw Error('Public snapshot exceeds 1 MB');
    const temporary = outputPath + '.tmp';
    fs.writeFileSync(temporary, publicText, { flag: 'wx' });
    fs.renameSync(temporary, outputPath);
    process.stdout.write(JSON.stringify({ mode: 'validated-local-snapshot', registeredProducts: snapshot.products.length }) + '\n');
  }
} catch (error) {
  process.stderr.write('Catalog import rejected: ' + error.message + '\n');
  process.exitCode = 1;
}
