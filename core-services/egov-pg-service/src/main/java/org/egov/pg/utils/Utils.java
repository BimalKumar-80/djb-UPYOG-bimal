package org.egov.pg.utils;

import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.util.regex.Pattern;

import org.springframework.web.util.UriComponentsBuilder;

public class Utils {

    private static final DecimalFormat CURRENCY_FORMATTER_RUPEE = new DecimalFormat("0.00");
    private static final DecimalFormat CURRENCY_FORMATTER_PAISE = new DecimalFormat("0");
    private static final Pattern WEB_ADDRESS = Pattern.compile("https?://[^/?#].*", Pattern.CASE_INSENSITIVE);

    private Utils() {
    };

    public static String formatAmtAsRupee(String txnAmount) {
        return CURRENCY_FORMATTER_RUPEE.format(Double.valueOf(txnAmount));
    }

    public static String formatAmtAsPaise(String txnAmount) {
        return CURRENCY_FORMATTER_PAISE.format(Double.valueOf(txnAmount) * 100);
    }

    public static String convertPaiseToRupee(String paise){
        return new BigDecimal(paise).movePointLeft(2).toPlainString();
    }

    /** Starts from an address given by a caller. Spring accepts any text since 6.2, so the check is made here. */
    public static UriComponentsBuilder webAddress(String address) {
        if (address == null || !WEB_ADDRESS.matcher(address).matches())
            throw new IllegalArgumentException("[" + address + "] is not a valid HTTP URL");
        return UriComponentsBuilder.fromUriString(address);
    }

}
