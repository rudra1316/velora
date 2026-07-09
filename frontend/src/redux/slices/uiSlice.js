import { createSlice } from '@reduxjs/toolkit'

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    sidebarOpen: true,
    activeModal: null,
    theme: 'light',
    notifications: [],
  },
  reducers: {
    toggleSidebar(state) { state.sidebarOpen = !state.sidebarOpen },
    setSidebarOpen(state, action) { state.sidebarOpen = action.payload },
    setModal(state, action) { state.activeModal = action.payload },
    addNotification(state, action) { state.notifications.unshift(action.payload) },
    clearNotifications(state) { state.notifications = [] },
  },
})

export const { toggleSidebar, setSidebarOpen, setModal, addNotification, clearNotifications } = uiSlice.actions
export default uiSlice.reducer
