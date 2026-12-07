import { createBrowserRouter, RouterProvider } from "react-router"
import HomePage from "./components/pages/Home"

// Definición de rutas principales de la aplicación.
const router = createBrowserRouter([
  {
    path: "/",
    element: <HomePage />
  }
]);

// Componente raíz que provee el enrutamiento a la aplicación.
function App() {
  return (<RouterProvider router={router}/>);
}

export default App;