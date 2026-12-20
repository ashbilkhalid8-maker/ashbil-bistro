

import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

function Menu() {
  const navigate = useNavigate()

  const [cart, setCart] = useState([])
  const [foods, setFoods] = useState([])
  const [loading, setLoading] = useState(true)
  const [placingOrder, setPlacingOrder] = useState(false)
  const [error, setError] = useState('')

  // Fetch food from FastAPI
  useEffect(() => {
    async function fetchFoods() {
      try {
        const response = await fetch('http://127.0.0.1:8000/foods')

        if (!response.ok) {
          throw new Error('Failed to fetch foods')
        }

        const data = await response.json()
        setFoods(data)

      } catch (error) {
        setError(error.message)

      } finally {
        setLoading(false)
      }
    }

    fetchFoods()
  }, [])

  // Add food to cart
  function addToCart(food) {
    setCart(currentCart => {
      const existingItem = currentCart.find(
        item => item.id === food.id
      )

      if (existingItem) {
        return currentCart.map(item =>
          item.id === food.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      }

      return [...currentCart, { ...food, quantity: 1 }]
    })
  }

  // Remove food from cart
  function removeFromCart(foodId) {
    setCart(currentCart =>
      currentCart.filter(item => item.id !== foodId)
    )
  }

  // Update quantity
  function updateQuantity(foodId, change) {
    setCart(currentCart =>
      currentCart.map(item =>
        item.id === foodId
          ? {
              ...item,
              quantity: Math.max(1, item.quantity + change)
            }
          : item
      )
    )
  }

  // Place order

async function placeOrder() {
  const token = localStorage.getItem('access_token')

  if (!token) {
    navigate('/login')
    return
  }

  if (cart.length === 0 || placingOrder) {
    return
  }

  setPlacingOrder(true)
  setError('')

  try {
    // STEP 1: Create the order in our backend
    const orderResponse = await fetch(
      'http://127.0.0.1:8000/orders',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          items: cart.map(item => ({
            food_id: item.id,
            quantity: item.quantity
          }))
        })
      }
    )

    const orderData = await orderResponse.json()

    if (!orderResponse.ok) {
      throw new Error(orderData.detail || 'Order creation failed')
    }

    // STEP 2: Ask backend to create Safepay checkout
    const checkoutResponse = await fetch(
      `http://127.0.0.1:8000/orders/${orderData.order_id}/checkout`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    )

    const checkoutData = await checkoutResponse.json()

    if (!checkoutResponse.ok) {
      throw new Error(
        checkoutData.detail || 'Could not create Safepay checkout'
      )
    }

    // STEP 3: Check that backend returned a checkout URL
    if (!checkoutData.checkout_url) {
      throw new Error('Safepay checkout URL was not received')
    }

    // STEP 4: Clear cart and redirect customer to Safepay
    setCart([])

    window.location.href = checkoutData.checkout_url

  } catch (error) {
    setError(error.message)

  } finally {
    setPlacingOrder(false)
  }
}

  // Calculate total quantity
  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  )

  // Calculate total price
  const totalPrice = cart.reduce(
    (total, item) => total + Number(item.price) * item.quantity,
    0
  )

  return (
    <div className="menu-page" id="menu">
      <h1>Our Delicious Menu</h1>

      <p>Your Cart: {cartCount} items</p>

      {loading && <p>Loading food...</p>}

      {error && <p>{error}</p>}

      {!loading && foods.filter(food => food.available).length === 0 && (
        <p>No food is currently available.</p>
      )}

      <div className="food-list">
        {foods.filter(food => food.available).map(food => (
          <div className="food-card" key={food.id}>
            <img src="/burger.png" alt={food.name} />

            <h2>{food.name}</h2>

            <p>Price: ${food.price}</p>

            <button onClick={() => addToCart(food)}>
              Add to Cart
            </button>
          </div>
        ))}
      </div>

      <div className="cart">
        <h2>Your Shopping Cart</h2>

        {cart.length === 0 ? (
          <p>Your cart is empty.</p>
        ) : (
          cart.map(item => (
            <div key={item.id}>
              <p>{item.name} - ${item.price}</p>

              <button onClick={() => updateQuantity(item.id, -1)}>
                -
              </button>

              <span> {item.quantity} </span>

              <button onClick={() => updateQuantity(item.id, 1)}>
                +
              </button>

              <button onClick={() => removeFromCart(item.id)}>
                Remove
              </button>
            </div>
          ))
        )}

        <h3>Total: ${totalPrice.toFixed(2)}</h3>

        <button
          onClick={placeOrder}
          disabled={cart.length === 0 || placingOrder}
        >
          {placingOrder ? 'Placing Order...' : 'Place Order'}
        </button>
      </div>
    </div>
  )
}

export default Menu



