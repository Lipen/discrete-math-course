/* RSA lab: mount the production Svelte workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import RsaApp from "../labs/rsa/RsaApp.svelte";

const target = must<HTMLElement>("#rsa-app");
mount(RsaApp, { target });
