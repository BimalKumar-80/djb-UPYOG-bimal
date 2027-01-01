package org.egov.pg.service.gateways.nttdata;

import java.net.URI;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

import org.egov.pg.models.Transaction;
import org.egov.pg.service.Gateway;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.env.Environment;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.util.UriComponents;
import org.springframework.web.util.UriComponentsBuilder;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.google.gson.Gson;

import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class NttdataGateway implements Gateway {

    private static final String GATEWAY_NAME = "NTTDATA";
    private final String MERCHANT_HOST;
    private final String MERCHANT_PATH_ATOM;
    private final String MERCHANT_PATH_STATUS;
    private final String MERCHANT_ID;
    private final String MERCHANT_PASSWORD;
    private final String HASH_KEY;
    private final String REQUEST_KEY;
    private final String RESPONSE_KEY;
    private final boolean ACTIVE;
    private ObjectMapper objectMapper;

    private final String ORIGINAL_RETURN_URL_KEY;
    private final String REDIRECT_URL;
    private RestTemplate restTemplate;

    @Autowired
    public NttdataGateway(@Qualifier("bankRestTemplate") RestTemplate restTemplate, ObjectMapper objectMapper, Environment environment) {
        this.restTemplate = restTemplate;
        this.objectMapper = objectMapper;

        ACTIVE = Boolean.valueOf(environment.getRequiredProperty("nttdata.active"));
        MERCHANT_ID =  environment.getRequiredProperty("nttdata.merchant.id");
        MERCHANT_PASSWORD = environment.getRequiredProperty("nttdata.merchant.password");
        HASH_KEY = environment.getRequiredProperty("nttdata.merchant.hash.key");
        REQUEST_KEY = environment.getRequiredProperty("nttdata.merchant.request.key");
        RESPONSE_KEY = environment.getRequiredProperty("nttdata.merchant.response.key");
        MERCHANT_HOST = environment.getRequiredProperty("nttdata.merchant.checkout.host");
        MERCHANT_PATH_ATOM=environment.getRequiredProperty("nttdata.gateway.url.atom");
        MERCHANT_PATH_STATUS = environment.getRequiredProperty("nttdata.gateway.url.status");
        REDIRECT_URL = environment.getRequiredProperty("nttdata.redirect.url");
        ORIGINAL_RETURN_URL_KEY = environment.getRequiredProperty("nttdata.original.return.url.key");
        
    }

    public ResponseParser decryptData(String encData)
    {
		String decData=AuthEncryption.getAuthDecrypted(encData, RESPONSE_KEY);

		try {
			ResponseParser resp = objectMapper.readValue(decData, ResponseParser.class);
			return resp;
		} catch (JsonProcessingException e) {
			// TODO Auto-generated catch block
			e.printStackTrace();
		}
		return null;

    }

    @Override
    public URI generateRedirectURI(Transaction transaction) {
    	String encryptedData = "";
		String decryptedData = "";


		String merchantId = MERCHANT_ID;

		String merchantTxnId = transaction.getTxnId();



		MerchDetails merchDetails = new MerchDetails();
		merchDetails.setMerchId(merchantId);
		merchDetails.setMerchTxnId(merchantTxnId);
		merchDetails.setUserId("");
		merchDetails.setPassword(MERCHANT_PASSWORD);
		DateTimeFormatter myFormat = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
		LocalDateTime date = LocalDateTime.now();
		String dateFormat = myFormat.format(date);
		merchDetails.setMerchTxnDate(dateFormat);
		PayDetails payDetails = new PayDetails();
		payDetails.setAmount(transaction.getTxnAmount());
		payDetails.setCustAccNo(transaction.getConsumerCode());
		payDetails.setTxnCurrency("INR");
		payDetails.setProduct("NSE");
		
		CustDetails custDetails = new CustDetails();
		custDetails.setCustEmail(transaction.getUser().getEmailId());
		custDetails.setCustMobile(transaction.getUser().getMobileNumber());

		HeadDetails headDetails = new HeadDetails();
		headDetails.setApi("AUTH");
		headDetails.setVersion("OTSv1.1");
		headDetails.setPlatform("FLASH");

		Extras extras = new Extras();
		extras.setUdf1("");
		extras.setUdf2("");
		extras.setUdf3("");
		extras.setUdf4("");
		extras.setUdf5("");

		PayInstrument payInstrument = new PayInstrument();

		payInstrument.setMerchDetails(merchDetails);
		payInstrument.setPayDetails(payDetails);
		payInstrument.setCustDetails(custDetails);
		payInstrument.setHeadDetails(headDetails);
		payInstrument.setExtras(extras);

		OtsTransaction otsTxn = new OtsTransaction();
		otsTxn.setPayInstrument(payInstrument);

		Gson gson = new Gson();
		String json = gson.toJson(otsTxn);

		String serverResp = "";
		String decryptResponse = "";
		String atomTokenId="";
		try {
			encryptedData = AuthEncryption.getAuthEncrypted(json, REQUEST_KEY);
			try {
			serverResp = AipayService.getAtomTokenId(merchantId, encryptedData,MERCHANT_PATH_ATOM);
			//serverResp="merchId";

			if ((serverResp != null) && (serverResp.startsWith("merchId"))) {
				decryptResponse = serverResp.split("\\&encData=")[1];

				decryptedData = AuthEncryption.getAuthDecrypted(decryptResponse, RESPONSE_KEY);

				ServerResponse serverResponse = new ServerResponse();
				serverResponse = (ServerResponse) gson.fromJson(decryptedData, ServerResponse.class);

				atomTokenId = serverResponse.getAtomTokenId();
				//atomTokenId="GGGGGG";
				
			} else {
				String errorDescription="Something Went Wrong!";
	            throw new CustomException(null, "Auth API response is not Valid!! ");

				
			}
		}
		catch (Exception e) {
            log.error("Some Error Occured in token API Call", e);
            throw new CustomException(null, "Some Error Occured in token API Call");
		}
			HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

            MultiValueMap<String, String> params = new LinkedMultiValueMap<>();
            params.add("atomTokenId", atomTokenId);
            params.add("merchId", merchantId);
            params.add("custEmail", transaction.getUser().getEmailId());
            params.add("custMobile", transaction.getUser().getMobileNumber());
            params.add("returnURL", getReturnUrl(transaction.getCallbackUrl(), REDIRECT_URL));
            UriComponents uriComponents = UriComponentsBuilder.fromHttpUrl(MERCHANT_HOST).queryParams(params)
                    .build();

            return uriComponents.toUri();
        } catch (Exception e) {
            log.error("NTT Data fetch Token failed", e);
            throw new CustomException("CHECKSUM_GEN_FAILED", " gateway redirect URI cannot be generated");
        }

    }

    @Override
    public Transaction fetchStatus(Transaction currentStatus, Map<String, String> params) {
        
		String merchantId = MERCHANT_ID;
		String merchantTxnId = currentStatus.getTxnId();

		MerchDetails merchDetails = new MerchDetails();
		merchDetails.setMerchId(merchantId);
		merchDetails.setMerchTxnId(merchantTxnId);
		merchDetails.setPassword(MERCHANT_PASSWORD);
		DateTimeFormatter myFormat = DateTimeFormatter.ofPattern("yyyy-MM-dd");
		LocalDateTime date = LocalDateTime.now();
		String dateFormat = myFormat.format(date);
		merchDetails.setMerchTxnDate(dateFormat);
		PayDetails payDetails = new PayDetails();
		payDetails.setAmount(currentStatus.getTxnAmount());
		payDetails.setTxnCurrency("INR");
		String signature=merchantId + MERCHANT_PASSWORD + merchantTxnId + currentStatus.getTxnAmount() + "INR" + "TXNVERIFICATION";
		payDetails.setSignature(AtomSignature.generateSignature(HASH_KEY,signature));
	
		HeadDetails headDetails = new HeadDetails();
		headDetails.setApi("TXNVERIFICATION");
		headDetails.setSource("OTS");
		
		PayInstrument payInstrument = new PayInstrument();

		payInstrument.setMerchDetails(merchDetails);
		payInstrument.setPayDetails(payDetails);
		payInstrument.setHeadDetails(headDetails);

		OtsTransaction otsTxn = new OtsTransaction();
		otsTxn.setPayInstrument(payInstrument);

		Gson gson = new Gson();
		String json = gson.toJson(otsTxn);

		String encryptedData="",decryptedData="";
		String serverResp = "";
		String decryptResponsee = "";
		try {
		
			encryptedData = AuthEncryption.getAuthEncrypted(json, REQUEST_KEY);
			try {
				serverResp = AipayService.getTransactionStatus(merchantId, encryptedData,MERCHANT_PATH_STATUS);
				//serverResp="merchId";

				if ((serverResp != null) && (serverResp.startsWith("encData"))) {
					decryptResponsee = serverResp.split("\\&merchId=")[0];
					String decryptResponse = decryptResponsee.split("encData=")[1];


					decryptedData = AuthEncryption.getAuthDecrypted(decryptResponse, RESPONSE_KEY);
					if(!decryptedData.contains("OTS0000"))
						throw new CustomException(null, "The bank did not confirm the payment");
					ResponseParser resp = objectMapper.readValue(decryptedData, ResponseParser.class);
		           return transformRawResponse(resp, currentStatus);
	
				} else {
					String errorDescription="Something Went Wrong!";
		            throw new CustomException(null, "Auth API response is not Valid!! ");

					
				}
			}
			catch (Exception e) {
	            log.error("Some Error Occured in Status API Call"+ e);
	            throw new CustomException(null, "Some Error Occured in Status API Call");
			}
		}
		catch (Exception e) {
            log.error("NTT Data fetch status failed", e);
            throw new CustomException("CHECKSUM_GEN_FAILED", "Gateway Status API error!!!");
        }
  	    }

    @Override
    public boolean isActive() {
        return ACTIVE;
    }

    @Override
    public String gatewayName() {
        return GATEWAY_NAME;
    }

    @Override
    public String transactionIdKeyInResponse() {
        return "transactionId";
    }

    private Transaction transformRawResponse(ResponseParser resp, Transaction currentStatus) {
        Transaction.TxnStatusEnum status;

        if(resp !=null && resp.getPayInstrument() !=null)
        {
        if (resp.getPayInstrument().get(0).getResponseDetails().getStatusCode().equals("OTS0000")) {
            status = Transaction.TxnStatusEnum.SUCCESS;

            return Transaction.builder()
                    .txnId(currentStatus.getTxnId())
                    .txnAmount(resp.getPayInstrument().get(0).getPayDetails().getTotalAmount())
                    .txnStatus(status)
                    .gatewayTxnId(resp.getPayInstrument().get(0).getPayModeSpecificData().getBankDetails().getBankTxnId())
                    .gatewayStatusCode(resp.getPayInstrument().get(0).getResponseDetails().getStatusCode())
                    .gatewayStatusMsg(resp.getPayInstrument().get(0).getResponseDetails().getMessage())
                    .responseJson(resp)
                    .build();
        } else {
            if (resp.getPayInstrument().get(0).getResponseDetails().getStatusCode().equalsIgnoreCase("OTS0551"))
                status = Transaction.TxnStatusEnum.PENDING;
            else
                status = Transaction.TxnStatusEnum.FAILURE;
            return Transaction.builder()
                    .txnId(currentStatus.getTxnId())
                    .txnStatus(status)
                    .gatewayTxnId(resp.getPayInstrument().get(0).getPayModeSpecificData().getBankDetails().getBankTxnId())
                    .gatewayStatusCode(resp.getPayInstrument().get(0).getResponseDetails().getStatusCode())
                    .gatewayStatusMsg(resp.getPayInstrument().get(0).getResponseDetails().getMessage())
                     .responseJson(resp)
                    .build();
        }
        }
        else
        {
        	log.error("Some Error Occured in Status API Call");
            throw new CustomException(null, "Some Error Occured in token API Call");
		}
        

    }
    private String getReturnUrl(String callbackUrl, String baseurl) {
        return UriComponentsBuilder.fromHttpUrl(baseurl).queryParam(ORIGINAL_RETURN_URL_KEY, callbackUrl).build().toUriString();
    }

    @Override
    public String generateRedirectFormData(Transaction transaction) {
        // TODO Auto-generated method stub
        return null;
    }

}
