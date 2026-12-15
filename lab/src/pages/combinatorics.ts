/* Combinatorics lab: mount the twelvefold-way workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
import TwelvefoldApp from "../labs/combinatorics/TwelvefoldApp.svelte";

const target = must<HTMLElement>("#combinatorics-app");
mount(TwelvefoldApp, { target });
