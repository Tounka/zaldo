import { PantallaDiferida } from "./assets/componentes/genericos/CargaDiferida";
import { diferido } from "./assets/funciones/cargaDiferida";

const ResumenCuentas = diferido(() => import("./assets/paginas/cuentas"), "ResumenCuentas");
const Home = diferido(() => import("./assets/paginas/home"), "Home");
const Login = diferido(() => import("./assets/paginas/login"), "Login", { adelantar: false });
const PaginaMovimientos = diferido(() => import("./assets/paginas/movimientos"), "PaginaMovimientos");
const PaginaPlanearCompras = diferido(() => import("./assets/paginas/compras"), "PaginaPlanearCompras");
const PaginaPrestamos = diferido(() => import("./assets/paginas/prestamos"), "PaginaPrestamos");
const PaginaCobranza = diferido(() => import("./assets/paginas/prestamos"), "PaginaCobranza");
const PaginaAhorros = diferido(() => import("./assets/paginas/ahorros"), "PaginaAhorros");
const PaginaAhorrosAnual = diferido(() => import("./assets/paginas/ahorros"), "PaginaAhorrosAnual");
const PaginaDespensa = diferido(() => import("./assets/paginas/despensa"), "PaginaDespensa");
const PaginaIngresos = diferido(() => import("./assets/paginas/ingresos"), "PaginaIngresos");
const PaginaPerfil = diferido(() => import("./assets/paginas/perfil"), "PaginaPerfil");
const PaginaSuperAdmin = diferido(() => import("./assets/paginas/superadmin"), "PaginaSuperAdmin", { adelantar: false });
const PaginaPareja = diferido(() => import("./assets/paginas/pareja"), "PaginaPareja");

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
    element: <PantallaDiferida><Login /></PantallaDiferida>,
    name: 'login'
  }
];
