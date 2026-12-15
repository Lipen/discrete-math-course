/* RSA lab: mount the production Svelte workbench. */
import { mount } from "svelte";
import { must } from "../core/dom";
import RsaApp from "../labs/rsa/RsaApp.svelte";

const target = must<HTMLElement>("#rsa-app");
mount(RsaApp, { target });
