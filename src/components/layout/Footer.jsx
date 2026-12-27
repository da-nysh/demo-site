import React from 'react'
import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-col">
          <h4>Browse</h4>
          <ul>
            <li><Link to="/?sort=popular">Most Popular</Link></li>
            <li><Link to="/?sort=recent">Most Recent</Link></li>
            <li><Link to="/?sort=rating">Top Rated</Link></li>
            <li><Link to="/?sort=likes">Most Liked</Link></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Categories</h4>
          <ul>
            <li><Link to="/category/asian">Asian</Link></li>
            <li><Link to="/category/big-tits">Big Tits</Link></li>
            <li><Link to="/category/milf">MILF</Link></li>
            <li><Link to="/category/hardcore">Hardcore</Link></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Pornstars</h4>
          <ul>
            <li><Link to="/pornstars">All Pornstars</Link></li>
            <li><Link to="/pornstars?sort=popular">Most Popular</Link></li>
            <li><Link to="/pornstars?sort=new">Newest</Link></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Channels</h4>
          <ul>
            <li><Link to="/channels">All Channels</Link></li>
            <li><Link to="/channels?sort=popular">Most Popular</Link></li>
            <li><Link to="/channels?sort=new">Newest</Link></li>
          </ul>
        </div>
        <div className="footer-col">
          <h4>Legal</h4>
          <ul>
            <li><a href="#">Contact</a></li>
            <li><a href="#">DMCA</a></li>
            <li><a href="#">Privacy Policy</a></li>
            <li><a href="#">Terms of Service</a></li>
            <li><a href="#">18 U.S.C. 2257</a></li>
          </ul>
        </div>
      </div>
      <div className="footer-bottom">
        <p>All models on this website are 18 years of age or older.</p>
        <p>&copy; 2026 Free Porn Pics. All rights reserved.</p>
      </div>
    </footer>
  )
}
