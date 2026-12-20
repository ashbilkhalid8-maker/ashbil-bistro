
import { useState, useEffect } from 'react'

function MyOrders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [cancellingId, setCancellingId] = useState(null)

  // Fetch all customer orders
  async function getMyOrders() {
    try {
      const token = localStorage.getItem('access_token')

      if (!token) {
        throw new Error('Please log in first.')
      }

      const response = await fetch(
        'http://127.0.0.1:8000/my-orders',
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Could not fetch orders')
      }

      setOrders(data)
      setMessage('')

    } catch (error) {
      setMessage(error.message)

    } finally {
      setLoading(false)
    }
  }

  // Automatically fetch orders when page opens
  useEffect(() => {
    getMyOrders()
  }, [])

  // Fetch details of one particular order
  async function viewOrderDetails(orderId) {
    try {
      setDetailsLoading(true)
      setSelectedOrder(null)

      const token = localStorage.getItem('access_token')

      const response = await fetch(
        `http://127.0.0.1:8000/my-orders/${orderId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Could not fetch order details')
      }

      setSelectedOrder(data)

    } catch (error) {
      setMessage(error.message)

    } finally {
      setDetailsLoading(false)
    }
  }

  // Cancel an order
  async function cancelOrder(orderId) {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this order?'
    )

    if (!confirmed) {
      return
    }

    try {
      setCancellingId(orderId)
      setMessage('')

      const token = localStorage.getItem('access_token')

      const response = await fetch(
        `http://127.0.0.1:8000/my-orders/${orderId}/cancel`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Could not cancel order')
      }

      setMessage(data.message)
      setSelectedOrder(null)

      // Refresh the order list
      await getMyOrders()

    } catch (error) {
      setMessage(error.message)

    } finally {
      setCancellingId(null)
    }
  }

  return (
    <div className="orders-page">
      <h1>My Orders</h1>

      {message && <p>{message}</p>}

      {loading ? (
        <p>Loading your orders...</p>
      ) : orders.length === 0 ? (
        <p>You haven't placed any orders yet.</p>
      ) : (
        orders.map(order => (
          <div key={order.order_id} className="order-card">

            <h2>Order #{order.order_id}</h2>

            <p>Status: {order.status}</p>

            <p>Total: ${Number(order.total_price).toFixed(2)}</p>

            <button
              onClick={() => viewOrderDetails(order.order_id)}
            >
              View Details
            </button>

            {order.status === 'pending' && (
              <button
                onClick={() => cancelOrder(order.order_id)}
                disabled={cancellingId === order.order_id}
              >
                {cancellingId === order.order_id
                  ? 'Cancelling...'
                  : 'Cancel Order'}
              </button>
            )}

          </div>
        ))
      )}

      {detailsLoading && (
        <p>Loading order details...</p>
      )}

      {selectedOrder && (
        <div className="order-details">
          <h2>Details for Order #{selectedOrder.order_id}</h2>

          <p>Status: {selectedOrder.status}</p>

          <h3>Food Items</h3>

          {selectedOrder.items.map((item, index) => (
            <div key={index}>
              <p>
                {item.food_name} × {item.quantity}
              </p>

              <p>
                Unit price: ${Number(item.price).toFixed(2)}
              </p>

              <p>
                Subtotal: $
                {(Number(item.price) * item.quantity).toFixed(2)}
              </p>
            </div>
          ))}

          <h3>
            Total: ${Number(selectedOrder.total_price).toFixed(2)}
          </h3>

          <button onClick={() => setSelectedOrder(null)}>
            Close Details
          </button>
        </div>
      )}

    </div>
  )
}

export default MyOrders




