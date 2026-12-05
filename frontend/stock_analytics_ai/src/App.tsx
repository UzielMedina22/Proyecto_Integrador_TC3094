import { createBrowserRouter, RouterProvider } from "react-router"
import HomePage from "./components/pages/Home"

const router = createBrowserRouter([
  {
    path: "/",
    element: <HomePage />
  }
]);

function App() {
  return (<RouterProvider router={router}/>);
}

export default App;