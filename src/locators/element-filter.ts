import { JSONElement } from './source-parsing.js';

export interface FilterOptions {
  includeTagNames?: string[];
  excludeTagNames?: string[];
  requireAttributes?: string[];
  minAttributeCount?: number;
  fetchableOnly?: boolean;
  clickableOnly?: boolean;
}

/**
 * Determines if an element matches the tag name filters
 */
function matchesTagFilters(
  element: JSONElement,
  includeTagNames: string[],
  excludeTagNames: string[]
): boolean {
  if (
    includeTagNames.length > 0 &&
    !includeTagNames.includes(element.tagName)
  ) {
    return false;
  }
  if (excludeTagNames.includes(element.tagName)) {
    return false;
  }
  return true;
}

/**
 * Determines if an element matches attribute-based filters
 */
function matchesAttributeFilters(
  element: JSONElement,
  requireAttributes: string[],
  minAttributeCount: number
): boolean {
  if (requireAttributes.length > 0) {
    const hasRequiredAttr = requireAttributes.some(
      (attr) => element.attributes && element.attributes[attr]
    );
    if (!hasRequiredAttr) {
      return false;
    }
  }

  if (
    element.attributes &&
    Object.keys(element.attributes).length < minAttributeCount
  ) {
    return false;
  }

  return true;
}

/**
 * Determines if an element is interactable/fetchable.
 * For Windows native apps, interactable elements are identified by their
 * LocalizedControlType (tag name) or UIA properties like IsEnabled/IsKeyboardFocusable.
 */
function isInteractableElement(
  element: JSONElement,
  _isNative: boolean,
  _automationName: string
): boolean {
  // Common Windows UIA control types that are typically interactable
  const interactableTags = [
    'Button',
    'CheckBox',
    'ComboBox',
    'Edit',
    'Hyperlink',
    'ListItem',
    'MenuItem',
    'RadioButton',
    'Slider',
    'Spinner',
    'SplitButton',
    'TabItem',
    'Text',
    'ToggleButton',
    'TreeItem',
  ];

  return (
    interactableTags.some((tag) => element.tagName.includes(tag)) ||
    element.attributes?.clickable === 'true' ||
    element.attributes?.focusable === 'true' ||
    element.attributes?.IsEnabled === 'true' ||
    element.attributes?.IsKeyboardFocusable === 'true'
  );
}

/**
 * Determines if an element should be included based on all filter criteria
 */
export function shouldIncludeElement(
  element: JSONElement,
  filters: FilterOptions,
  isNative: boolean,
  automationName: string
): boolean {
  const {
    includeTagNames = [],
    excludeTagNames = ['hierarchy'],
    requireAttributes = [],
    minAttributeCount = 0,
    fetchableOnly = false,
    clickableOnly = false,
  } = filters;

  if (!matchesTagFilters(element, includeTagNames, excludeTagNames)) {
    return false;
  }

  if (!matchesAttributeFilters(element, requireAttributes, minAttributeCount)) {
    return false;
  }

  if (clickableOnly && element.attributes?.clickable !== 'true') {
    return false;
  }

  if (
    fetchableOnly &&
    !isInteractableElement(element, isNative, automationName)
  ) {
    return false;
  }

  return true;
}
