import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Forbidden } from "@/components/Forbidden";
import { canAccess, homeFor } from "@/lib/nav";
import { useStore } from "@/lib/store";
import { Login } from "@/pages/Login";
import { Home } from "@/pages/Home";
import { Sale } from "@/pages/Sale";
import { Inventory } from "@/pages/Inventory";
import { Scheduler } from "@/pages/Scheduler";
import { Field } from "@/pages/Field";
import { Users } from "@/pages/Users";
import { Mapping } from "@/pages/Mapping";
import { DatabaseProof } from "@/pages/DatabaseProof";
import { Diagrams } from "@/pages/Diagrams";
import { Presentation } from "@/pages/Presentation";
import { Slides } from "@/pages/Slides";
import type { ReactElement } from "react";

function Guard({ path, children }: { path: string; children: ReactElement }) {
  const user = useStore((s) => s.currentUser)!;
  return canAccess(user.role, path) ? children : <Forbidden />;
}

export default function App() {
  const user = useStore((s) => s.currentUser);
  const location = useLocation();

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace state={{ from: location }} />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<Navigate to={homeFor(user.role)} replace />} />
      {/* full-screen presentation deck — outside the management chrome */}
      <Route path="/slides" element={<Slides />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/sale" element={<Guard path="/sale"><Sale /></Guard>} />
        <Route path="/inventory" element={<Guard path="/inventory"><Inventory /></Guard>} />
        <Route path="/scheduler" element={<Guard path="/scheduler"><Scheduler /></Guard>} />
        <Route path="/field" element={<Guard path="/field"><Field /></Guard>} />
        <Route path="/users" element={<Guard path="/users"><Users /></Guard>} />
        <Route path="/presentation" element={<Guard path="/presentation"><Presentation /></Guard>} />
        <Route path="/mapping" element={<Guard path="/mapping"><Mapping /></Guard>} />
        <Route path="/database" element={<Guard path="/database"><DatabaseProof /></Guard>} />
        <Route path="/diagrams" element={<Guard path="/diagrams"><Diagrams /></Guard>} />
        <Route path="*" element={<Navigate to={homeFor(user.role)} replace />} />
      </Route>
    </Routes>
  );
}
