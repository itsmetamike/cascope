// Builds (does not send) a 0.1 GRAM -> TesREED swap on the STON.fi v2.1 testnet router.
// Usage: node worker/scripts/stonfi-probe.mjs <testnet wallet address>
import { TonClient, toNano } from '@ton/ton'
import { DEX, pTON } from '@ston-fi/sdk'

const wallet = process.argv[2]
if (!wallet) { console.error('usage: stonfi-probe.mjs <wallet address>'); process.exit(1) }
const client = new TonClient({ endpoint: 'https://testnet.toncenter.com/api/v2/jsonRPC', apiKey: process.env.TONCENTER_KEY })
const router = client.open(DEX.v2_1.Router.CPI.create('kQALh-JBBIKK7gr0o4AVf9JZnEsFndqO0qTCyT-D-yBsWk0v'))
const p = await router.getSwapTonToJettonTxParams({
  userWalletAddress: wallet,
  proxyTon: pTON.v2_1.create('kQACS30DNoUQ7NfApPvzh7eBmSZ9L4ygJ-lkNWtba8TQT-Px'),
  offerAmount: toNano('0.1'),
  askJettonAddress: 'kQDLvsZol3juZyOAVG8tWsJntOxeEZWEaWCbbSjYakQpuYN5',
  minAskAmount: '1',
})
console.log('router', p.to.toString({ testOnly: true }), 'value', p.value.toString(), 'nanoGRAM, body bits', p.body?.bits.length)
