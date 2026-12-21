
import './App.css'
import {Route, Routes} from 'react-router-dom'
import {Toaster} from 'react-hot-toast'
import  Navbar  from './components/site/Navbar'
import  Home  from './pages/Home'
import Blogs from './pages/Blogs'
import  Footer  from './components/site/Footer'
import {About }  from './components/site/About'
import { Events } from './components/site/Events'
import Loading from './components/site/Loading'
import { lazy, Suspense } from 'react'

// Chargée à la demande : le rendu Markdown n'est utile que sur cette page.
const BlogDetails = lazy(() => import('./pages/BlogDetails'))



function App() {
 
  

  return(
    <>
      <Toaster />
      <Navbar />   
      <Suspense fallback={<Loading />}>
      <Routes>
        <Route  path='/' element={<Home />}/>
        <Route  path='/about' element={<About />}/>
        <Route  path='/blogs' element={<Blogs />}/>
        <Route path='/blog/:slug' element={<BlogDetails />} />
        <Route path='/events' element={<Events />} />
      </Routes>
      </Suspense>


      <br /><br />
      <Footer />
     


    </>
  )
  
}

export default App
