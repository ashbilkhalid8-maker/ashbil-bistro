

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

function Login({ onLogin }) {
  const navigate = useNavigate()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  async function handleLogin(event) {
    event.preventDefault()

    try {
      const formData = new URLSearchParams()

      formData.append('username', email)
      formData.append('password', password)

      const response = await fetch(
        'http://127.0.0.1:8000/login',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          body: formData
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Login failed')
      }

     localStorage.setItem('access_token', data.access_token)

const loggedInUser = await onLogin()

if (!loggedInUser) {
  throw new Error('Could not load your profile. Please try again.')
}

setMessage('Login successful!')

navigate(
  loggedInUser.is_admin ? '/admin' : '/my-orders',
  { replace: true }
)

    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <div className="login-page">
      <h1>Login to Ashbil Bistro</h1>

      <form onSubmit={handleLogin}>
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

        <button type="submit">Login</button>
      </form>

      <p>{message}</p>
    </div>
  )
}

export default Login
