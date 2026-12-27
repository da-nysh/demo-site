import React from 'react'
import Header from './Header'
import Navigation from './Navigation'
import Footer from './Footer'

export default function Layout({ children }) {
  return (
    <div id="wrapper">
      <Header />
      <Navigation />
      <div id="content" role="main">
        {children}
      </div>
      <Footer />
    </div>
  )
}
