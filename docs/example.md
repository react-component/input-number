---
title: Example
nav:
  title: Example
  path: /example
---

## simple

<code src="./demo/simple.tsx"></code>

## prefix-suffix

<code src="./demo/prefix-suffix.tsx"></code>

## allow-clear

<code src="./demo/allow-clear.tsx"></code>

## combination-key-format

<code src="./demo/combination-key-format.tsx"></code>

## custom

<code src="./demo/custom.tsx"></code>

## debug

<code src="./demo/debug.tsx"></code>

## decimal

<code src="./demo/decimal.tsx"></code>

## Accept a comma or a dot

Try `0,5` and `0.5`, then press Enter or move focus away. The parser converts either input to the same decimal string. The formatter keeps the text intact while typing, including a trailing separator, and uses the selected separator on commit. Switch the display separator to see the stored value stay the same.

Use this pattern only for **ungrouped** numbers. Here `1,234` means `1.234`. If your users paste grouped numbers, choose an explicit input locale first. With `stringMode`, the example keeps long decimal strings out of JavaScript's `Number` conversion.

<code src="./demo/decimal-separators.tsx"></code>

## formatter

<code src="./demo/formatter.tsx"></code>

## input-control

<code src="./demo/input-control.tsx"></code>

## precision

<code src="./demo/precision.tsx"></code>

## small-step

<code src="./demo/small-step.tsx"></code>

## on-step

<code src="./demo/on-step.tsx"></code>

## wheel

<code src="./demo/wheel.tsx"></code>

## focus

<code src="./demo/focus.tsx"></code>

## spinner

<code src="./demo/spinner.tsx"></code>
