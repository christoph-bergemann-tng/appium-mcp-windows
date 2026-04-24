import { describe, test, expect } from '@jest/globals';
import { generateAllElementLocators } from '../locators/generate-all-locators.js';

describe('generateAllElementLocators', () => {
  // Sample XML for testing - Windows UIA element tree
  const sampleXML = `
    <hierarchy>
      <Window Name="Calculator" AutomationId="MainWindow" ClassName="ApplicationFrameWindow">
        <Group Name="Number pad" AutomationId="NumberPad">
          <Button Name="One" AutomationId="num1Button" clickable="true" enabled="true" displayed="true" />
          <Button Name="Two" AutomationId="num2Button" clickable="true" enabled="true" displayed="true" />
          <Edit Name="Display" AutomationId="CalculatorResults" clickable="true" enabled="true" displayed="true" />
        </Group>
      </Window>
    </hierarchy>
  `;

  test('should return an array when given valid XML', () => {
    const result = generateAllElementLocators(sampleXML, true, 'windows');

    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBeGreaterThan(0);

    if (result.length > 0) {
      const element = result[0];
      expect(element).toHaveProperty('tagName');
      expect(element).toHaveProperty('locators');
      expect(element).toHaveProperty('text');
      expect(element).toHaveProperty('contentDesc');
      expect(element).toHaveProperty('resourceId');
      expect(element).toHaveProperty('clickable');
      expect(element).toHaveProperty('enabled');
      expect(element).toHaveProperty('displayed');
    }
  });

  test('should return an empty array when given invalid XML', () => {
    const result = generateAllElementLocators(
      '<hierarchy></hierarchy>',
      true,
      'windows'
    );

    expect(Array.isArray(result)).toBe(true);
    expect(result.length).toBe(0);
  });

  test('should apply includeTagNames filter correctly', () => {
    const result = generateAllElementLocators(sampleXML, true, 'windows', {
      includeTagNames: ['Button'],
    });

    if (result.length > 0) {
      expect(
        result.every((element) => element.tagName.includes('Button'))
      ).toBe(true);
    }
  });

  test('should apply excludeTagNames filter correctly', () => {
    const result = generateAllElementLocators(sampleXML, true, 'windows', {
      excludeTagNames: ['Button'],
    });

    expect(result.every((element) => !element.tagName.includes('Button'))).toBe(
      true
    );
  });

  test('should apply minAttributeCount filter correctly', () => {
    const result = generateAllElementLocators(sampleXML, true, 'windows', {
      minAttributeCount: 3,
    });

    if (result.length > 0) {
      expect(result.length).toBeLessThanOrEqual(
        generateAllElementLocators(sampleXML, true, 'windows').length
      );
    }
  });

  test('should handle fetchableOnly filter for Windows', () => {
    const result = generateAllElementLocators(sampleXML, true, 'windows', {
      fetchableOnly: true,
    });

    // Verify the result contains only interactable Windows elements
    if (result.length > 0) {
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

      expect(
        result.every(
          (element) =>
            interactableTags.some((tag) => element.tagName.includes(tag)) ||
            element.clickable === true
        )
      ).toBe(true);
    }
  });

  test('should handle clickableOnly filter correctly', () => {
    const result = generateAllElementLocators(sampleXML, true, 'windows', {
      clickableOnly: true,
    });

    expect(result.every((element) => element.clickable === true)).toBe(true);
  });
});
