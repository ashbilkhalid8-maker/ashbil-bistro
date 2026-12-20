


import { useState } from 'react'

function Admin() {
  const [orders, setOrders] = useState([])
  const [foods, setFoods] = useState([])
  const [message, setMessage] = useState('')

  const [editingFoodId, setEditingFoodId] = useState(null)
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [available, setAvailable] = useState(true)

  async function fetchOrders() {
    try {
      const token = localStorage.getItem('access_token')

      const response = await fetch(
        'http://127.0.0.1:8000/admin/orders',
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
      setMessage('Orders loaded successfully!')

    } catch (error) {
      setMessage(error.message)
    }
  }

  async function fetchFoods() {
    try {
      const response = await fetch(
        'http://127.0.0.1:8000/foods'
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Could not fetch foods')
      }

      setFoods(data)
      setMessage('Foods loaded successfully!')

    } catch (error) {
      setMessage(error.message)
    }
  }

  async function addFood(event) {
    event.preventDefault()

    try {
      const token = localStorage.getItem('access_token')

      const response = await fetch(
        'http://127.0.0.1:8000/foods',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            name,
            price: Number(price),
            available
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Could not add food')
      }

      setMessage('Food added successfully!')
      resetForm()
      await fetchFoods()

    } catch (error) {
      setMessage(error.message)
    }
  }

  function startEditing(food) {
    setEditingFoodId(food.id)
    setName(food.name)
    setPrice(String(food.price))
    setAvailable(food.available)
  }

  function resetForm() {
    setEditingFoodId(null)
    setName('')
    setPrice('')
    setAvailable(true)
  }

  async function updateFood(event) {
    event.preventDefault()

    try {
      const token = localStorage.getItem('access_token')

      const response = await fetch(
        `http://127.0.0.1:8000/foods/${editingFoodId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            name,
            price: Number(price),
            available
          })
        }
      )
      async function deleteFood(foodId) {
  const confirmed = window.confirm(
    'Are you sure you want to delete this food?'
  )

  if (!confirmed) {
    return
  }

  try {
    const token = localStorage.getItem('access_token')

    const response = await fetch(
      `http://127.0.0.1:8000/foods/${foodId}`,
      {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.detail || 'Could not delete food')
    }

    setMessage('Food deleted successfully!')
    await fetchFoods()

  } catch (error) {
    setMessage(error.message)
  }
}

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Could not update food')
      }

      setMessage('Food updated successfully!')
      resetForm()
      await fetchFoods()

    } catch (error) {
      setMessage(error.message)
    }
  }

  async function updateOrderStatus(orderId, newStatus) {
    try {
      const token = localStorage.getItem('access_token')

      const response = await fetch(
        `http://127.0.0.1:8000/admin/orders/${orderId}/status`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            status: newStatus
          })
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Status update failed')
      }

      setMessage(data.message || 'Order status updated!')
      await fetchOrders()

    } catch (error) {
      setMessage(error.message)
    }
  }

  return (
    <div className="admin-page">
      <h1>Admin Dashboard</h1>

      <p>{message}</p>

      <hr />

      <h2>Food Management</h2>

      <button onClick={fetchFoods}>
        Load Foods
      </button>

      <form onSubmit={editingFoodId ? updateFood : addFood}>
        <h3>
          {editingFoodId ? 'Edit Food' : 'Add New Food'}
        </h3>

        <input
          type="text"
          placeholder="Food name"
          value={name}
          onChange={event => setName(event.target.value)}
          required
        />

        <input
          type="number"
          placeholder="Price"
          value={price}
          onChange={event => setPrice(event.target.value)}
          min="0"
          step="0.01"
          required
        />

        <label>
          <input
            type="checkbox"
            checked={available}
            onChange={event => setAvailable(event.target.checked)}
          />
          Available
        </label>

        <button type="submit">
          {editingFoodId ? 'Save Changes' : 'Add Food'}
        </button>

        {editingFoodId && (
          <button type="button" onClick={resetForm}>
            Cancel Edit
          </button>
        )}
      </form>

      {foods.map(food => (
        <div key={food.id} className="order-card">
          <h3>{food.name}</h3>

          <p>Price: ${food.price}</p>

          <p>
            Availability: {food.available ? 'Available' : 'Unavailable'}
          </p>

          <button onClick={() => startEditing(food)}>
            Edit
          </button>
          <button onClick={() => toggleAvailability(food)}>
  {food.available ? 'Make Unavailable' : 'Make Available'}
</button>
          <button onClick={() => deleteFood(food.id)}>
  Delete
</button>
        </div>
      ))}

      <hr />

      <h2>Order Management</h2>

      <button onClick={fetchOrders}>
        Load All Orders
      </button>

      {orders.map(order => (
        <div key={order.order_id} className="order-card">
          <h3>Order #{order.order_id}</h3>

          <p>Customer: {order.customer_email}</p>
          <p>Total: ${order.total_price}</p>
          <p>Status: {order.status}</p>

          <button onClick={() => updateOrderStatus(order.order_id, 'pending')}>
            Pending
          </button>

          <button onClick={() => updateOrderStatus(order.order_id, 'preparing')}>
            Preparing
          </button>

          <button onClick={() => updateOrderStatus(order.order_id, 'completed')}>
            Completed
          </button>

          <h3>Ordered Items</h3>

          {order.items.map((item, index) => (
            <p key={index}>
              {item.food_name} × {item.quantity} — ${item.price}
            </p>
          ))}
        </div>
      ))}
    </div>
  )
}

export default Admin



async function toggleAvailability(food) {
  try {
    const token = localStorage.getItem('access_token')

    const response = await fetch(
      `http://127.0.0.1:8000/foods/${food.id}`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: food.name,
          price: Number(food.price),
          available: !food.available
        })
      }
    )

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.detail || 'Could not update availability')
    }

    setMessage('Food availability updated!')
    await fetchFoods()

  } catch (error) {
    setMessage(error.message)
  }
}




