package org.egov.userevent.web.validator;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Node;
import org.jsoup.parser.Parser;
import org.jsoup.safety.Cleaner;
import org.jsoup.safety.Safelist;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

public class SafeHtmlValidator implements ConstraintValidator<SafeHtml, CharSequence> {

    @Override
    public boolean isValid(CharSequence value, ConstraintValidatorContext context) {
        if (value == null)
            return true;
        // The XML parser keeps every element, also those an HTML parser would silently drop at this place
        Document fragment = Jsoup.parse(value.toString(), "", Parser.xmlParser());
        Document document = Document.createShell("");
        for (Node node : fragment.childNodes())
            document.body().appendChild(node.clone());
        return new Cleaner(Safelist.relaxed()).isValid(document);
    }
}
