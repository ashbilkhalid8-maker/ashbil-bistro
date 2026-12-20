import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

function PaymentSuccess() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [message, setMessage] = useState('Verifying payment...')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function verifyPayment() {
      const token = localStorage.getItem('access_token')
      const orderId = searchParams.get('order_id')

      if (!token || !orderId) {
        setMessage('Login or order information is missing.')
        setLoading(false)
        return
      }

      try {
        const response = await fetch(
          `http://127.0.0.1:8000/orders/${orderId}/verify-payment`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(data.detail || 'Verification failed')
        }

        setMessage(
          data.payment_status === 'paid'
            ? 'Payment successful! Your order is paid.'
            : data.message || 'Payment is not confirmed yet.'
        )

      } catch (error) {
        setMessage(error.message)

      } finally {
        setLoading(false)
      }
    }

    verifyPayment()
  }, [searchParams])

  return (
    <div className="payment-result">
      <h1>Payment Status</h1>
      <p>{message}</p>

      {loading ? (
        <p>Please wait...</p>
      ) : (
        <button onClick={() => navigate('/my-orders')}>
          View My Orders
        </button>
      )}
    </div>
  )
}

export default PaymentSuccess