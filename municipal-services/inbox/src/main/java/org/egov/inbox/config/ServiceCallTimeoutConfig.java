package org.egov.inbox.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.http.client.BufferingClientHttpRequestFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

/**
 * Puts a time limit on the calls to the other services. The RestTemplate comes from the tracer library, which waits
 * without limit. Its logging and its way of sending a request stay as they are.
 */
@Component
public class ServiceCallTimeoutConfig implements BeanPostProcessor {

	@Value("${service.call.connect.timeout.ms}")
	private int connectTimeout;

	@Value("${service.call.read.timeout.ms}")
	private int readTimeout;

	@Override
	public Object postProcessAfterInitialization(Object bean, String beanName) {
		if (bean instanceof RestTemplate restTemplate) {
			SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
			factory.setConnectTimeout(connectTimeout);
			factory.setReadTimeout(readTimeout);
			restTemplate.setRequestFactory(new BufferingClientHttpRequestFactory(factory));
		}
		return bean;
	}
}
