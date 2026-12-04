import { ResumenCuentas } from "./assets/paginas/cuentas";
import { Home } from "./assets/paginas/home";
import { Login } from "./assets/paginas/login";
import { PaginaMovimientos } from "./assets/paginas/movimientos";
import { PaginaPlanearCompras } from "./assets/paginas/compras";
import { PaginaPrestamos, PaginaCobranza } from "./assets/paginas/prestamos";
import { PaginaAhorros, PaginaAhorrosAnual } from "./assets/paginas/ahorros";
import { PaginaDespensa } from "./assets/paginas/despensa";
import { PaginaIngresos } from "./assets/paginas/ingresos";
import { PaginaPerfil } from "./assets/paginas/perfil";
import { PaginaSuperAdmin } from "./assets/paginas/superadmin";
import { PaginaPareja } from "./assets/paginas/pareja";

export const rutasConMenu = [
  {
    path: '/home',
    element: <Home />,
    name: 'inicio'
  },
  {
    path: '/ingresos',
    element: <PaginaIngresos />,
    name: 'ingresos'
  },
  {
    path: '/movimientos',
    element: <PaginaMovimientos />,
    name: 'movimientos'
  },
  {
    path: '/compras',
    element: <PaginaPlanearCompras />,
    name: 'compras'
  },
  {
    path: '/cuentas',
    element: <ResumenCuentas />,
    name: 'cuentas'
  },
  {
    path: '/cobranza',
    element: <PaginaCobranza />,
    name: 'cobranza'
  },
  {
    path: '/prestamos',
    element: <PaginaPrestamos />,
    name: 'prestamos'
  },
  {
    path: '/ahorros',
    element: <PaginaAhorros />,
    name: 'ahorros'
  },
  {
    path: '/ahorros/anual',
    element: <PaginaAhorrosAnual />,
    name: 'ahorros-anual'
  },
  {
    path: '/despensa',
    element: <PaginaDespensa />,
    name: 'despensa'
  },
  {
    path: '/pareja',
    element: <PaginaPareja />,
    name: 'pareja'
  },
  {
    path: '/perfil',
    element: <PaginaPerfil />,
    name: 'perfil'
  },
  {
    // La página redirige a /home si la sesión no trae el claim de super admin.
    path: '/superadmin',
    element: <PaginaSuperAdmin />,
    name: 'superadmin'
  }
];

export const rutasSinMenu = [
  {
    path: '/',
    element: <Login />,
    name: 'login'
  }
];
