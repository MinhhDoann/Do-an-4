import Header from "./component/Header";
import Footer from "./component/Footer";
import HomePage from "./pages/HomePage";
import "./App.css";

export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Đến nội dung chính
      </a>
      <Header />
      <HomePage />
      <Footer />
    </>
  );
}
