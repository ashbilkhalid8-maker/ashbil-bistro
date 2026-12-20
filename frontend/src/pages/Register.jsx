
import { useState } from 'react'

function Register() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  async function handleRegister(event) {
    event.preventDefault()

    try {
      const response = await fetch(
        'http://127.0.0.1:8000/register',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: email,
            password: password
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Registration failed'
        )
      }

      setMessage(data.message)

    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <div className="register-page">
      <h1>Create Your Account</h1>

      <form onSubmit={handleRegister}>
        <input
          type="email"
          placeholder="Enter your email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <input
          type="password"
          placeholder="Enter your password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        <button type="submit">
          Register
        </button>
      </form>

      <p>{message}</p>
    </div>
  )
}

export default Register
