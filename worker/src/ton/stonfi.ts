// GRAM -> jetton swap on the STON.fi DEX v2.1 testnet router. Mainnet tokens don't exist on
// testnet, so every buy swaps into TesREED, a testnet jetton standing in for the card's CA.
import { TonClient } from '@ton/ton'
import { DEX, pTON } from '@ston-fi/sdk'

// From the STON.fi docs, "Testnet swaps".
export const STONFI_TESTNET = {
  router: 'kQALh-JBBIKK7gr0o4AVf9JZnEsFndqO0qTCyT-D-yBsWk0v',
  proxyTon: 'kQACS30DNoUQ7NfApPvzh7eBmSZ9L4ygJ-lkNWtba8TQT-Px',
  standIn: 'kQDLvsZol3juZyOAVG8tWsJntOxeEZWEaWCbbSjYakQpuYN5', // TesREED
}

export async function swapParams(env: { TONCENTER_KEY?: string }, wallet: string, offerNano: bigint) {
  const client = new TonClient({ endpoint: 'https://testnet.toncenter.com/api/v2/jsonRPC', apiKey: env.TONCENTER_KEY })
  const router = client.open(DEX.v2_1.Router.CPI.create(STONFI_TESTNET.router))
  const proxyTon = pTON.v2_1.create(STONFI_TESTNET.proxyTon)
  for (let attempt = 0; ; attempt++) {
    try {
      return await router.getSwapTonToJettonTxParams({
        userWalletAddress: wallet,
        proxyTon,
        offerAmount: offerNano,
        askJettonAddress: STONFI_TESTNET.standIn,
        minAskAmount: '1',
      })
    } catch (e) {
      // the router build makes several toncenter calls; keyless access rate-limits them
      if (attempt >= 4 || !String((e as Error).message).includes('429')) throw e
      await new Promise(r => setTimeout(r, 1200 * (attempt + 1)))
    }
  }
}
