import { describe, expect, it } from 'vitest'
import { neighbours } from '@/lib/neighbours'

const items = ['a', 'b', 'c'].map((slug) => ({ slug }))

describe('neighbours', () => {
  it('follows the order of the scroll', () => {
    expect(neighbours(items, 'b')).toEqual({ previous: items[0], next: items[2] })
  })

  it('wraps around at both ends', () => {
    expect(neighbours(items, 'a').previous).toBe(items[2])
    expect(neighbours(items, 'c').next).toBe(items[0])
  })

  it('has no neighbours when there is only one item', () => {
    expect(neighbours([items[0]], 'a')).toEqual({ previous: null, next: null })
  })

  it('shows the other item on both sides when there are two', () => {
    const two = items.slice(0, 2)
    expect(neighbours(two, 'a')).toEqual({ previous: two[1], next: two[1] })
    expect(neighbours(two, 'b')).toEqual({ previous: two[0], next: two[0] })
  })

  it('gives null on both sides for an unknown slug', () => {
    expect(neighbours(items, 'nope')).toEqual({ previous: null, next: null })
    expect(neighbours([], 'a')).toEqual({ previous: null, next: null })
  })
})
