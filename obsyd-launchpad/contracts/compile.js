const solc = require('solc'); const fs = require('fs'); const path = require('path');
const dir = process.argv[2] || __dirname;
const sources = {};
for (const f of ['ObsydToken.sol','ObsydLaunchpad.sol','ObsydSolanaBridge.sol']) sources[f] = { content: fs.readFileSync(path.join(dir,f),'utf8') };
const input = { language:'Solidity', sources, settings:{ optimizer:{enabled:true, runs:200}, evmVersion:'paris', viaIR:true,
  outputSelection:{'*':{'*':['abi','evm.bytecode.object','evm.deployedBytecode.object']}}}};
function findImports(p){ try { return {contents: fs.readFileSync(require.resolve(p),'utf8')}; } catch(e){ return {error:'not found '+p}; } }
const out = JSON.parse(solc.compile(JSON.stringify(input), {import: findImports}));
let bad=false; for (const e of out.errors||[]) { console.log(e.formattedMessage); if (e.severity==='error') bad=true; }
if (bad) process.exit(1);
const res = {};
for (const [file, cs] of Object.entries(out.contracts)) for (const [name, c] of Object.entries(cs)) {
  if (!['ObsydToken','ObsydLaunchpad','ObsydSolanaBridge'].includes(name)) continue;
  res[name] = { abi: c.abi, bytecode: '0x'+c.evm.bytecode.object };
  console.log(name, 'runtime size', c.evm.deployedBytecode.object.length/2);
}
fs.writeFileSync('build.json', JSON.stringify(res));
