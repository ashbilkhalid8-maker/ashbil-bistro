
import { useEffect, useState } from 'react'
import { Link, Routes, Route , useNavigate  } from 'react-router-dom'

import ProtectedRoute from './components/ProtectedRoute'
import Menu from './pages/Menu'
import Register from './pages/Register'
import Login from './pages/Login'
import Admin from './pages/Admin'
import MyOrders from './pages/MyOrders'
import PaymentSuccess from './pages/PaymentSuccess'
import PaymentCancel from './pages/PaymentCancel'
import './App.css'

function App() {
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)

  async function getProfile() {
    setAuthLoading(true)

    const token = localStorage.getItem('access_token')

    if (!token) {
      setUser(null)
      setAuthLoading(false)
      return null
    }

    try {
      const response = await fetch(
        'http://127.0.0.1:8000/users/me',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      if (!response.ok) {
        localStorage.removeItem('access_token')
        setUser(null)
        return null
      }

      const data = await response.json()
      setUser(data)

      return data

    } catch (error) {
      console.log(error)
      setUser(null)
      return null

    } finally {
      setAuthLoading(false)
    }
  }

  useEffect(() => {
    getProfile()
  }, [])

  function handleLogout() {
    localStorage.removeItem('access_token')
    setUser(null)
    navigate('/login', { replace: true })
  }

  return (
    <>
      <header>
        <div className="logo">
          <img src="/logo.png" alt="Ashbil Bistro Logo" />
          <h2>Ashbil Bistro</h2>
        </div>

        <nav>
          <Link to="/">Home</Link>
          <Link to="/menu">Menu</Link>

          {!user && !authLoading && (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
            </>
          )}

          {user && !user.is_admin && (
            <Link to="/my-orders">My Orders</Link>
          )}

          {user && user.is_admin && (
            <Link to="/admin">Admin</Link>
          )}

          {user && (
            <>
              <span>
                Logged in as: {user.is_admin ? 'Admin' : 'Customer'}
              </span>

              <button onClick={handleLogout}>
                Logout
              </button>
            </>
          )}
        </nav>
      </header>

      <main>
        <Routes>
          <Route
            path="/"
            element={
              <section className="hero">
                <img
                  src="/poster.png"
                  alt="Ashbil Bistro restaurant poster"
                />

                <div className="hero-text">
                  <h1>Welcome to Ashbil Bistro</h1>

                  <p>
                    Where every bite tells a story.
                    Eat tasty food and stay happy!
                  </p>

                  <Link to="/menu">Explore Our Menu</Link>
                </div>
              </section>
            }
          />

          <Route path="/menu" element={<Menu />} />

          <Route
            path="/login"
            element={<Login onLogin={getProfile} />}
          />

          <Route path="/register" element={<Register />} />

          <Route
            path="/admin"
            element={
              <ProtectedRoute
                user={user}
                authLoading={authLoading}
                requiredRole="admin"
              >
                <Admin />
              </ProtectedRoute>
            }
          />

          <Route
            path="/my-orders"
            element={
              <ProtectedRoute
                user={user}
                authLoading={authLoading}
                requiredRole="customer"
              >
                <MyOrders />
              </ProtectedRoute>
            }
          />

          <Route path="/payment-success" element={<PaymentSuccess />} />
          <Route path="/payment-cancel" element={<PaymentCancel />} />
        </Routes>
      </main>
    </>
  )
}

export default App
