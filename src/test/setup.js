// Runs before every unit test file (vitest.config.js). The network is off:
// a test that tries to reach any real address fails at once, instead of
// calling the family's real script. Tests that need answers use the test
// backend (mockBackend.js) or their own stub.
import { applyHousehold } from '../family/household'
import { SAMPLE_HOUSEHOLD } from './sampleHousehold'

applyHousehold(SAMPLE_HOUSEHOLD)

globalThis.fetch = async url => {
  throw new Error(`Unit tests have no network (tried ${String(url).split('?')[0]})`)
}
