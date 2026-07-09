import Navbar from './Navbar.jsx'

export default function PublicLayout({ children }) {
  return (
    <div className="min-h-screen bg-[#f7faf8]">
      <Navbar />
      <div className="pt-14 md:pt-16">{children}</div>
    </div>
  )
}
