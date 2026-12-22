import type { Payload } from 'payload'
import { beforeAll, describe, expect, it } from 'vitest'

import { getTestPayload } from '../setup/database'

const password = 'a-long-test-password-1'

describe('accounts', () => {
  let payload: Payload
  let user: Awaited<ReturnType<Payload['create']>>

  beforeAll(async () => {
    payload = await getTestPayload()
    // The setup script is the only way to make an account, so it skips access rules.
    user = await payload.create({
      collection: 'users',
      data: { email: 'owner@example.com', password },
    })
  })

  it('refuses a visitor reading users', async () => {
    await expect(payload.find({ collection: 'users', overrideAccess: false })).rejects.toThrow()
  })

  it('refuses creating a second account, even when signed in', async () => {
    await expect(
      payload.create({
        collection: 'users',
        data: { email: 'second@example.com', password },
        user,
        overrideAccess: false,
      }),
    ).rejects.toThrow()
  })

  it('refuses deleting the account, even when signed in', async () => {
    await expect(
      payload.delete({ collection: 'users', id: user.id, user, overrideAccess: false }),
    ).rejects.toThrow()
  })

  it('locks the account after 5 wrong passwords, even for the right one', async () => {
    await payload.create({
      collection: 'users',
      data: { email: 'locked@example.com', password },
    })
    const login = (attempt: string) =>
      payload.login({ collection: 'users', data: { email: 'locked@example.com', password: attempt } })

    for (let i = 0; i < 5; i++) await expect(login('wrong')).rejects.toThrow()
    await expect(login(password)).rejects.toThrow(/locked/i)
  })
})
