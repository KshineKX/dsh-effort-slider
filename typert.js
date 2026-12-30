import { z } from 'zod'
import { effortRemoteContribution } from './lib/remote-contract.js'
const remote = effortRemoteContribution(z)
export const TYPERT = { package:remote.package, face:'host', schemas:[], model:{services:[],events:[],objects:[]}, invocations:remote.descriptors }
