import type { ErrorCode } from '../shared/types'

/** Kesalahan yang pesannya aman dan berguna untuk ditampilkan ke pengguna. */
export class AppError extends Error {
  constructor(message: string, readonly code: ErrorCode = 'OTHER') {
    super(message)
  }
}
