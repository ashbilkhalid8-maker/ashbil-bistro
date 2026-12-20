import { useNavigate } from 'react-router-dom'

function PaymentCancel() {
  const navigate = useNavigate()

  return (
    <div className="payment-result">
      <h1>Payment Cancelled</h1>

      <p>Your payment was not completed. Your order remains unpaid.</p>

      <button onClick={() => navigate('/my-orders')}>
        View My Orders
      </button>

      <button onClick={() => navigate('/menu')}>
        Return to Menu
      </button>
    </div>
  )
}

export default PaymentCancel