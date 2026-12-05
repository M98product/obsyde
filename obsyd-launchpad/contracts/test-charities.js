const ganache = require('ganache'); const { ethers } = require('ethers'); const b = require('./build.json');
const assert = (c,m)=>{ if(!c){ console.error('FAIL', m); process.exit(1);} else console.log('ok -', m); };
const P = (o)=>Object.assign({name:'Test',symbol:'TEST',image:'https://x/i.png',description:'d',twitter:'',telegram:'',website:'',charityId:0,feeBps:100,minTokensOut:0},o);
(async()=>{
  const g = ganache.provider({logging:{quiet:true}, chain:{hardfork:'merge'}, wallet:{totalAccounts:6, defaultBalance:10000}});
  const provider = new ethers.BrowserProvider(g);
  const bal = async a => BigInt(await provider.send('eth_getBalance',[a,'latest']));
  const [owner, platform, charity, alice, bob, carol] = await Promise.all([0,1,2,3,4,5].map(i=>provider.getSigner(i)));
  const dep = async (a,s,...x)=>{const c=await new ethers.ContractFactory(a.abi,a.bytecode,s).deploy(...x); await c.waitForDeployment(); return c;};
  const lp = await dep(b.ObsydLaunchpad, owner, platform.address, ethers.ZeroAddress, ethers.ZeroAddress);
  const er = async (p,m)=>{ try { await (await p).wait(); assert(false,m);} catch { assert(true,m);} };
  const chs = await lp.getCharities();
  assert(chs.length===3 && chs[0].name==='Lung Cancer Foundation of America' && chs[2].name==='SAVE THE FROGS!', 'three seeded charities');
  assert(chs[0].solana==='0xd2ad8fae6ac4708cee3401a0220ad4b9319703603ace2f4786cc53693ab69e35' && chs[1].solana==='0x04cb0bdb0361ed473901b9be5dab04765d984bb899a99ba3e408684ced2b8688' && chs[2].solana==='0x9a189507b895fbf43268e8b090272cd0395050eb56513827fd9874a0ca484426', 'Solana addresses seeded');
  await (await lp.connect(alice).createCoin(P({charityId:0}), {value: ethers.parseEther('1')})).wait();
  let c0 = (await lp.getCharities())[0];
  assert(c0.held === ethers.parseEther('0.005') && c0.donated === c0.held, 'donation held in contract until the bridge is connected');
  await er(lp.connect(bob).releaseDonations(0), 'cannot release before the bridge is set');
  await er(lp.connect(alice).proposeDestination(0, charity.address, ethers.ZeroHash), 'only owner proposes destination');
  await er(lp.proposeDestination(0, charity.address, ethers.id('x')), 'exactly one destination');
  // the owner switches charity 0 to a Robinhood Chain wallet (48h timelock)
  await (await lp.proposeDestination(0, charity.address, ethers.ZeroHash)).wait();
  await er(lp.connect(bob).applyDestination(0), 'timelock enforced');
  await provider.send('evm_increaseTime',[2*86400+5]); await provider.send('evm_mine',[]);
  { const pd = await lp.pendingDest(0); const blk = await provider.send('eth_getBlockByNumber',['latest',false]); console.log('eta', pd.eta, 'now', BigInt(blk.timestamp)); }
  try { await lp.connect(bob).applyDestination.staticCall(0); console.log('static ok'); } catch(e) { console.log('static err', e.revert?.name, e.data); }
  await (await lp.connect(bob).applyDestination(0, {gasLimit: 300000})).wait();
  const before = await bal(charity.address);
  try { await lp.connect(bob).releaseDonations.staticCall(0); console.log('rel static ok'); } catch(e) { console.log('rel static err', e.revert?.name, e.shortMessage); }
  console.log('charity0', (await lp.getCharities())[0]);
  await (await lp.connect(bob).releaseDonations(0, {gasLimit: 300000})).wait();
  assert(await bal(charity.address) - before === ethers.parseEther('0.005'), 'held donations released to charity wallet');
  c0 = (await lp.getCharities())[0]; assert(c0.held===0n && c0.released===ethers.parseEther('0.005'), 'accounting after release');
  const b2 = await bal(charity.address);
  await (await lp.connect(bob).buy(await lp.allCoins(0), 0, {value: ethers.parseEther('1')})).wait();
  assert(await bal(charity.address) - b2 === ethers.parseEther('0.005'), 'once connected, donations are sent live');
  // solana route with mock bridge
  const bridgeSrc = { abi: [{"type":"function","name":"bridgeToSolana","stateMutability":"payable","inputs":[{"name":"r","type":"bytes32"}],"outputs":[]},{"type":"function","name":"last","stateMutability":"view","inputs":[],"outputs":[{"type":"bytes32"}]}] };
  // tiny mock: store recipient in slot0 ; runtime: CALLDATALOAD(4) SSTORE(0) ; last(): SLOAD(0) return
  const solc = require('solc');
  const src = 'pragma solidity ^0.8.24; contract M { bytes32 public last; uint public got; function bridgeToSolana(bytes32 r) external payable { last = r; got += msg.value; } }';
  const out = JSON.parse(solc.compile(JSON.stringify({language:'Solidity',sources:{'M.sol':{content:src}},settings:{evmVersion:'paris',outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}})));
  const M = out.contracts['M.sol'].M; const mock = await dep({abi:M.abi, bytecode:'0x'+M.evm.bytecode.object}, owner);
  await (await lp.connect(carol).createCoin(P({charityId:1}), {value: ethers.parseEther('2')})).wait();
  const sol = ethers.id('solana-pubkey');
  await (await lp.proposeDestination(1, ethers.ZeroAddress, sol)).wait();
  await (await lp.proposeBridge(await mock.getAddress())).wait();
  await provider.send('evm_increaseTime',[2*86400+5]); await provider.send('evm_mine',[]);
  await (await lp.applyDestination(1)).wait(); await (await lp.applyBridge()).wait();
  await (await lp.connect(alice).releaseDonations(1)).wait();
  assert(await mock.last() === sol && await mock.got() === ethers.parseEther('0.01'), 'held donations bridged to Solana recipient');
  await (await lp.addCharity('New','https://n.org', ethers.ZeroHash)).wait(); assert((await lp.charitiesCount())===4n, 'owner can add charity');
  // mode « wallet de dons » : les dons partent en direct vers le wallet de l'équipe
  const lp2 = await dep(b.ObsydLaunchpad, owner, platform.address, ethers.ZeroAddress, carol.address);
  const ch2 = await lp2.getCharities();
  assert(ch2.length===3 && ch2.every(c => c.wallet===carol.address) && ch2[0].solana==='0xd2ad8fae6ac4708cee3401a0220ad4b9319703603ace2f4786cc53693ab69e35', 'donation wallet set on seeded charities, Solana kept as reference');
  const cb = await bal(carol.address);
  await (await lp2.connect(alice).createCoin(P({charityId:2}), {value: ethers.parseEther('1')})).wait();
  assert(await bal(carol.address) - cb === ethers.parseEther('0.005'), 'donation paid live to the donation wallet');
  await (await lp2.addCharity('Extra','https://e.org', ethers.ZeroHash)).wait();
  assert((await lp2.getCharities())[3].wallet === carol.address, 'new charities also use the donation wallet');
  console.log('ALL GOOD');
})().catch(e=>{console.error(e); process.exit(1);});
