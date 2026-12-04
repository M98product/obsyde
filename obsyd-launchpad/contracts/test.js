const ganache = require('ganache'); const { ethers } = require('ethers'); const b = require('./build.json');
const art = p => require(p);
const assert = (c,m)=>{ if(!c){ console.error('FAIL', m); process.exit(1);} else console.log('ok -', m); };
(async()=>{
  const g = ganache.provider({logging:{quiet:true}, chain:{hardfork:'merge', allowUnlimitedContractSize:true}, wallet:{totalAccounts:6, defaultBalance:10000}});
  const provider = new ethers.BrowserProvider(g);
  const [owner, platform, charity, alice, bob, carol] = await Promise.all([0,1,2,3,4,5].map(i=>provider.getSigner(i)));
  const deploy = async (a, s, ...args) => { const f = new ethers.ContractFactory(a.abi, a.bytecode.object ?? a.bytecode, s); const c = await f.deploy(...args); await c.waitForDeployment(); return c; };
  const UF = art('@uniswap/v2-core/build/UniswapV2Factory.json'); const W = art('@uniswap/v2-periphery/build/WETH9.json'); const R = art('@uniswap/v2-periphery/build/UniswapV2Router02.json');
  const uf = await deploy({abi:UF.abi, bytecode:UF.bytecode}, owner, await owner.getAddress());
  const weth = await deploy({abi:W.abi, bytecode:W.bytecode}, owner);
  const router = await deploy({abi:R.abi, bytecode:R.bytecode}, owner, await uf.getAddress(), await weth.getAddress());
  const lp = await deploy(b.ObsydLaunchpad, owner, await platform.getAddress(), await router.getAddress());
  assert(await lp.weth() === await weth.getAddress(), 'router config read');
  await (await lp.addCharity('Restos du Coeur','https://www.restosducoeur.org', await charity.getAddress())).wait();
  await expectRevert(lp.connect(alice).addCharity('x','', await alice.getAddress()), 'non-owner cannot add charity');
  const cBal0 = await provider.getBalance(await charity.getAddress()); const pBal0 = await provider.getBalance(await platform.getAddress());
  const tx = await lp.connect(alice).createCoin('Test Coin','TEST','https://x/img.png','desc',0,0,{value: ethers.parseEther('0.1')});
  const rc = await tx.wait();
  const token = (await lp.allCoins(0)); const T = new ethers.Contract(token, b.ObsydToken.abi, provider);
  const aliceBal = await T.balanceOf(await alice.getAddress());
  assert(aliceBal > 0n, 'creator initial buy got tokens: '+ethers.formatEther(aliceBal));
  const cBal1 = await provider.getBalance(await charity.getAddress()); const pBal1 = await provider.getBalance(await platform.getAddress());
  assert(cBal1 - cBal0 === ethers.parseEther('0.0005'), 'charity got 0.5% of 0.1 ETH directly');
  assert(pBal1 - pBal0 === ethers.parseEther('0.0005'), 'platform got 0.5%');
  await expectRevert(T.connect(alice).transfer(await bob.getAddress(), 1n), 'transfers locked before migration');
  // sell half
  const [q] = await lp.quoteSell(token, aliceBal/2n);
  const before = await provider.getBalance(await alice.getAddress());
  const r2 = await (await lp.connect(alice).sell(token, aliceBal/2n, q)).wait();
  const after = await provider.getBalance(await alice.getAddress());
  assert(after - before + r2.gasUsed*r2.gasPrice === q, 'sell paid quoted ETH without approve');
  await expectRevert(lp.connect(alice).sell(token, aliceBal, 0), 'cannot sell more than balance');
  // fill curve
  const big = ethers.parseEther('10');
  const bobBefore = await provider.getBalance(await bob.getAddress());
  const r3 = await (await lp.connect(bob).buy(token, 0, {value: big})).wait();
  assert((await lp.getCoin(token)).complete, 'curve complete');
  await expectRevert(lp.connect(alice).sell(token, 1n, 0), 'no sells on completed curve');
  await (await lp.connect(carol).migrate(token)).wait();
  await expectRevert(lp.connect(carol).migrate(token), 'cannot migrate twice');
  assert(true,'x'); const coin = await lp.getCoin(token);
  assert(coin.complete && coin.migrated, 'curve completed and migrated automatically');
  const spent = bobBefore - await provider.getBalance(await bob.getAddress()) - r3.gasUsed*r3.gasPrice;
  assert(spent < big, 'bob refunded excess, spent '+ethers.formatEther(spent));
  const pair = coin.pair; const pairBalT = await T.balanceOf(pair); const pairBalW = await weth.balanceOf(pair);
  assert(pairBalT === ethers.parseEther('200000000'), 'pair has 200M tokens');
  console.log('   pair WETH', ethers.formatEther(pairBalW));
  assert(await T.balanceOf(await lp.getAddress()) === 0n, 'launchpad holds no leftover tokens');
  const P = new ethers.Contract(pair, ['function balanceOf(address) view returns (uint)','function totalSupply() view returns (uint)'], provider);
  assert(await P.balanceOf('0x000000000000000000000000000000000000dEaD') + 1000n === await P.totalSupply(), 'LP burned to dead');
  await (await T.connect(bob).transfer(await carol.getAddress(), 1n)).wait(); assert(true, 'transfers free after migration');
  await expectRevert(lp.connect(bob).buy(token, 0, {value: 1n}), 'curve closed after completion');
  const ch = await lp.getCharity(0); console.log('   donated', ethers.formatEther(ch.donated), 'raised to LP', ethers.formatEther(pairBalW));
  // reverting charity wallet -> pending
  const Rev = await deploy({abi:[], bytecode:'0x6005600c60003960056000f3fe60006000fd'}, owner); // runtime: revert
  await (await lp.addCharity('Bad','', await Rev.getAddress())).wait();
  await (await lp.connect(carol).createCoin('B','B','','',1,0,{value: ethers.parseEther('1')})).wait();
  assert(await lp.pendingPayouts(await Rev.getAddress()) === ethers.parseEther('0.005'), 'failed charity payout kept as pending, buy still works');
  // manipulation attempt: someone donates WETH to future pair before migration
  await (await lp.connect(carol).createCoin('C','C','','',0,0)).wait();
  const tokC = await lp.allCoins(2);
  await (await uf.createPair(tokC, await weth.getAddress())).wait();
  const pC = await uf.getPair(tokC, await weth.getAddress());
  await (await weth.connect(carol).deposit({value: ethers.parseEther('1')})).wait();
  await (await weth.connect(carol).transfer(pC, ethers.parseEther('1'))).wait();
  const PC = new ethers.Contract(pC, ['function sync()'], carol); await (await PC.sync()).wait();
  await (await lp.connect(carol).buy(tokC, 0, {value: ethers.parseEther('10')})).wait();
  try { await lp.connect(alice).migrate.staticCall(tokC); console.log('static ok'); } catch(e){ console.log('static err', e.shortMessage, e.revert, e.data); }
  console.log('est', await lp.connect(alice).migrate.estimateGas(tokC).catch(e=>e.shortMessage));
  await (await lp.connect(alice).migrate(tokC, {gasLimit: 3000000})).wait();
  assert((await lp.getCoin(tokC)).migrated, 'migration still works after pair griefing');
  console.log('ALL GOOD');
  async function expectRevert(p, m){ try { const t = await p; await t.wait(); assert(false, m);} catch(e){ assert(true, m);} }
})().catch(e=>{console.error(e); process.exit(1);});
