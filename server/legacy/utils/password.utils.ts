import bcrypt from 'bcryptjs'

const SALT_ROUNDS = 12 // cost factor — 2^12 iterations

export const hashPassword = async (password: string): Promise<string> => {
  return bcrypt.hash(password, SALT_ROUNDS)
}

export const comparePassword = async (
  plain: string,
  hashed: string
): Promise<boolean> => {
  return bcrypt.compare(plain, hashed)
}
