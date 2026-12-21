import { createRoot } from 'react-dom/client'
//import './index.css'
import './styles.css'
import App from './App.js'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      // Une erreur 4xx ne se corrige pas en réessayant.
      retry: (count, error: any) => count < 2 && !(error?.response?.status < 500),
    },
  },
})

createRoot(document.getElementById('root')!).render(
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
         <App />
      </QueryClientProvider>
    </BrowserRouter>
)
