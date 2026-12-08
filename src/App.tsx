import { lazy, Suspense, useEffect, useRef, useState } from "react";
import Shell from "./components/Shell";
import { useRoute } from "./lib/router";
import { chapterById } from "./lib/course";
import { pageTitle } from "./lib/title";
import Today from "./pages/Today";
import { LoadBoundary, LoadingContent } from "./components/LoadBoundary";
import StorageNotice from "./components/StorageNotice";
const Chapters = lazy(() => import("./pages/Chapters"));
const ChapterPage = lazy(() => import("./pages/Chapter"));
const Practice = lazy(() => import("./pages/Practice"));
const FlashcardsPage = lazy(() => import("./pages/Flashcards"));
const Subnetting = lazy(() => import("./pages/Subnetting"));
const DrillPage = lazy(() => import("./pages/Drill"));
const Tickets = lazy(() => import("./pages/Tickets"));
const Plan = lazy(() => import("./pages/Plan"));
const Blueprint = lazy(() => import("./pages/Blueprint"));
const Settings = lazy(() => import("./pages/Settings"));
const Glossary = lazy(() => import("./pages/Glossary"));
const Reference = lazy(() => import("./pages/Reference"));

/**
 * Tells a screen reader which page a navigation landed on. The hash router swaps the page in
 * place, so without this nothing is announced. Silent on first load, when the browser reads the
 * document title itself.
 */
function RouteAnnouncer({ title }: { title: string }) {
  const initial = useRef(title);
  const [moved, setMoved] = useState(false);
  useEffect(() => { if (title !== initial.current) setMoved(true); }, [title]);
  return <p role="status" style={{ position: "absolute", left: -9999 }}>{moved ? title : ""}</p>;
}

export default function App() {
  const route = useRoute();
  const title = pageTitle(route.path, route.parts, (id) => chapterById.get(id)?.title);
  useEffect(() => { document.title = title; }, [title]);
  let page: React.ReactNode;
  switch (route.path) {
    case "": page = <Today />; break;
    case "chapters": page = <Chapters />; break;
    case "chapter": page = <ChapterPage id={route.parts[0] ?? ""} tab={route.parts[1] ?? "learn"} />; break;
    case "practice": page = <Practice />; break;
    case "cards": page = <FlashcardsPage />; break;
    case "subnetting": page = <Subnetting />; break;
    case "drill": page = <DrillPage />; break;
    case "tickets": page = <Tickets id={route.parts[0]} />; break;
    case "plan": page = <Plan />; break;
    case "blueprint": page = <Blueprint />; break;
    case "glossary": page = <Glossary />; break;
    case "reference": page = <Reference />; break;
    case "settings": page = <Settings />; break;
    default:
      page = (
        <div className="page narrow"><div className="eyebrow">404</div><h1 className="display">Nothing here.</h1><p><a className="btn" href="#/">Back to today</a></p></div>
      );
  }
  return <Shell><RouteAnnouncer title={title} /><StorageNotice /><LoadBoundary key={route.path + "/" + route.parts.join("/")}><Suspense fallback={<LoadingContent />}>{page}</Suspense></LoadBoundary></Shell>;
}
