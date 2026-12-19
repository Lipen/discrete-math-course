/* Graph traversal lab: mount the BFS/DFS workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import TraversalApp from "../labs/graph-traversal/TraversalApp.svelte";

const target = must<HTMLElement>("#graph-traversal-app");
mount(TraversalApp, { target });
