import { AuthProvider } from './context/AuthContext'
import AppRouter from './routes/AppRouter'
import './styles/globals.css'

function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  )
}

export default App
