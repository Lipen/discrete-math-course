/* Theory of computation lab: mount the Svelte tabbed workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
import TheoryApp from "../labs/computation/TheoryApp.svelte";

const target = must<HTMLElement>("#computation-app");
mount(TheoryApp, { target });
