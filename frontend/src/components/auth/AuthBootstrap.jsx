import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { restoreSession } from '../../services/authService.js'

export default function AuthBootstrap() {
  const dispatch = useDispatch()
  const { sessionChecked } = useSelector(s => s.auth)

  useEffect(() => {
    if (sessionChecked) return
    restoreSession(dispatch)
  }, [dispatch, sessionChecked])

  return null
}
