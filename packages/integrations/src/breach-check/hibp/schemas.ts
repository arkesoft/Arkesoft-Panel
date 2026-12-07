import { z } from 'zod'

import { PREFIX_LENGTH } from './constants.js'

export const rangePrefixSchema = z
  .string()
  .length(PREFIX_LENGTH)
  .regex(/^[0-9A-F]+$/)
export const rangeRowSchema = z.tuple([
  z.string().regex(/^[0-9a-f]{35}$/i),
  z.string().regex(/^[0-9]+$/),
])
