/**
 * Resource for Java template files
 */
export default function javaTemplatesResource(server: any) {
  server.addResource({
    uri: 'generate://code-with-locators',
    name: 'Generate Code With Locators',
    description: `Generate code for the current page with locators which was retrieved from generate_locators tool.
    The code should be generated in the same priority order as the locators were generated.
    For Windows the priority order is:
      'accessibility id',
      'id',
      'class name',
      'xpath',
    which follows the page object pattern. Do not strictly create test cases, just generate the code for locators.`,
    mimeType: 'text/plain',
    async load() {
      return {
        message:
          'Java templates for Windows desktop automation, use this and generate code for the current page',
        instruction:
          'Use these templates to generate code for the current page',
        text: `
package templates;

import io.appium.java_client.AppiumDriver;
import io.appium.java_client.pagefactory.AppiumFieldDecorator;
import org.openqa.selenium.WebElement;
import org.openqa.selenium.support.FindBy;
import org.openqa.selenium.support.PageFactory;

import java.time.Duration;

/**
 * This class demonstrates using PageFactory with Appium for Windows
 * desktop app locators using @FindBy annotations.
 * Locator strategies supported by the Windows driver:
 *   - accessibility id (AutomationId)
 *   - name (Name property)
 *   - class name (ClassName / LocalizedControlType)
 *   - id (RuntimeId)
 *   - xpath
 *   - tag name (LocalizedControlType)
 */
public class locators {

    // ========== EXAMPLE ELEMENTS ==========

    /**
     * Text input field located by accessibility id (AutomationId)
     */
    @FindBy(name = "txtInput")
    public WebElement inputField;

    /**
     * Submit button located by name
     */
    @FindBy(name = "Submit")
    public WebElement submitButton;

    /**
     * Constructor that initializes the PageFactory
     *
     * @param driver AppiumDriver instance
     */
    public locators(AppiumDriver driver) {
        PageFactory.initElements(new AppiumFieldDecorator(driver, Duration.ofSeconds(10)), this);
    }
}
    `,
      };
    },
  });
}
