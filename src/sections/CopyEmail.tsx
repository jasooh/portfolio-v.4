'use client'

import { useState } from 'react'

export function CopyEmail({ email }: { email: string }) {
  const [message, setMessage] = useState('')
  return (
    <>
      <button
        type="button"
        aria-label="Copy email address"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(email)
            setMessage('Copied.')
          } catch {
            setMessage(`Could not copy. The address is ${email}.`)
          }
        }}
      >
        Copy email
      </button>
      <span role="status">{message}</span>
    </>
  )
}
