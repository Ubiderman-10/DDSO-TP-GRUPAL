import { Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RutaPrivada } from "./auth/RutaPrivada";
import { SoloInvitados } from "./auth/SoloInvitados";
import { Roles } from "./auth/roles";
import { BuscarColaboradoras } from "./pages/busqueda/BuscarColaboradoras";
import { ExplorarProyectos } from "./pages/busqueda/ExplorarProyectos";
import { EnConstruccion } from "./pages/EnConstruccion";
import { Mensajes } from "./pages/mensajes/Mensajes";
import { Inicio } from "./pages/Inicio";
import { Login } from "./pages/Login";
import { NoEncontrada } from "./pages/NoEncontrada";
import { MiPerfil } from "./pages/perfil/MiPerfil";
import { FormularioHito } from "./pages/proyecto/FormularioHito";
import { FormularioPerfil } from "./pages/proyecto/FormularioPerfil";
import { FormularioProyecto } from "./pages/proyecto/FormularioProyecto";
import { MisProyectos } from "./pages/proyecto/MisProyectos";
import { ProyectoPagina } from "./pages/proyecto/ProyectoPagina";
import { EleccionRegistro } from "./pages/registro/EleccionRegistro";
import { RegistroColectivo } from "./pages/registro/RegistroColectivo";
import { RegistroPersona } from "./pages/registro/RegistroPersona";
import { MisPostulaciones } from "./pages/postulaciones/MisPostulaciones";
import { RevisarPostulaciones } from "./pages/postulaciones/RevisarPostulaciones";
import { MiOrganizacion } from "./pages/colectivo/MiOrganizacion";
import { LineaDeTiempo } from "./pages/colectivo/LineaDeTiempo";
import { Estadisticas } from "./pages/Estadisticas";

const soloInvitados = (pantalla) => <SoloInvitados>{pantalla}</SoloInvitados>;

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="estadisticas" element={<Estadisticas />} />
        <Route path="login" element={soloInvitados(<Login />)} />
        <Route path="registro" element={soloInvitados(<EleccionRegistro />)} />
        <Route path="registro/persona" element={soloInvitados(<RegistroPersona />)} />
        <Route path="registro/colectivo" element={soloInvitados(<RegistroColectivo />)} />
        <Route path="proyectos" element={<ExplorarProyectos />} />
        <Route
          path="mis-proyectos"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <MisProyectos />
            </RutaPrivada>
          }
        />
        <Route
          path="mi-organizacion"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <MiOrganizacion />
            </RutaPrivada>
          }
        />
        <Route
          path="proyectos/nuevo"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <FormularioProyecto />
            </RutaPrivada>
          }
        />
        <Route
          path="proyectos/:proyectoId/editar"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <FormularioProyecto />
            </RutaPrivada>
          }
        />
        <Route
          path="proyectos/:proyectoId/perfiles/nuevo"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <FormularioPerfil />
            </RutaPrivada>
          }
        />
        <Route
          path="proyectos/:proyectoId/perfiles/:perfilId/editar"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <FormularioPerfil />
            </RutaPrivada>
          }
        />
        <Route
          path="proyectos/:proyectoId/hitos/nuevo"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <FormularioHito />
            </RutaPrivada>
          }
        />
        <Route
          path="proyectos/:proyectoId/hitos/:hitoId/editar"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <FormularioHito />
            </RutaPrivada>
          }
        />
        <Route
          path="proyectos/:proyectoId/perfiles/:perfilId/colaboradoras"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <BuscarColaboradoras />
            </RutaPrivada>
          }
        />
        <Route
          path="proyectos/:proyectoId/perfiles/:perfilId/postulaciones"
          element={
            <RutaPrivada roles={[Roles.COLECTIVO]}>
              <RevisarPostulaciones />
            </RutaPrivada>
          }
        />
        <Route path="proyectos/:proyectoId" element={<ProyectoPagina />} />
        <Route path="colectivos/:colectivoId/linea-de-tiempo" element={<LineaDeTiempo />} />
        <Route
          path="mi-perfil"
          element={
            <RutaPrivada roles={[Roles.PERSONA_COLABORADORA]}>
              <MiPerfil />
            </RutaPrivada>
          }
        />
        <Route
          path="mis-postulaciones"
          element={
            <RutaPrivada roles={[Roles.PERSONA_COLABORADORA]}>
              <MisPostulaciones />
            </RutaPrivada>
          }
        />
        <Route
          path="mensajes"
          element={
            <RutaPrivada>
              <Mensajes />
            </RutaPrivada>
          }
        />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}

export default App;