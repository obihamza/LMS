import { useNavigate } from 'react-router-dom'
import { useAction } from '../../../hooks/useApi.js'
import { paymentsApi } from '../paymentsSlice.js'

/** Opens a payment for a section, then goes to Stripe's page or to our own payment page. Returns [pay, busy]. */
export function useCheckout() {
  const navigate = useNavigate()
  const [start, busy] = useAction(paymentsApi, 'start')
  const pay = async (sectionId) => {
    const result = await start({ id: sectionId })
    if (!result.ok) return
    const { payment, checkout_url: url } = result.data
    if (url?.startsWith('https://checkout.stripe.com/')) window.location.assign(url)
    else navigate(`/app/payments/${payment.id}`)
  }
  return [pay, busy]
}
